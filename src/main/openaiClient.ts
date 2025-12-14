import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { AppSettings } from './settingsStore';
import { Scene } from './db';

export type PollResult = {
  status: 'running' | 'succeeded' | 'failed';
  progress?: number;
  resultUrls?: string[];
  base64Images?: string[];
  videoUrl?: string;
  errorMessage?: string;
  revisedPrompt?: string;
};

function readFileAsBase64(filePath?: string): string | undefined {
  if (!filePath) return undefined;
  const buffer = fs.readFileSync(filePath);
  return buffer.toString('base64');
}

function toDataUrl(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  const mime = filePathMime(filePath);
  return `data:${mime};base64,${readFileAsBase64(filePath)}`;
}

function filePathMime(filePath?: string): string {
  const ext = (filePath && path.extname(filePath).toLowerCase()) || '';
  return ext === '.png'
    ? 'image/png'
    : ext === '.webp'
    ? 'image/webp'
    : ext === '.gif'
    ? 'image/gif'
    : ext === '.jpg' || ext === '.jpeg'
    ? 'image/jpeg'
    : 'image/png';
}

function buildUrl(base: string, pathname: string): string {
  return base.replace(/\/+$/, '') + '/' + pathname.replace(/^\//, '');
}

export class OpenAICompatibleClient {
  private settings: AppSettings;

  constructor(settings: AppSettings) {
    this.settings = settings;
  }

  private getProvider(): 'apicore' | 'aicso' | 'google' {
    if (this.settings.provider) return this.settings.provider;
    const base = this.settings.baseUrl || '';
    if (base.includes('aicso')) return 'aicso';
    if (base.includes('googleapis')) return 'google';
    return 'apicore';
  }

  private parseImageUrlsFromContent(content?: string): string[] {
    if (!content) return [];
    const urls = new Set<string>();
    const mdRegex = /!\[[^\]]*\]\((https?:\/\/[^\s)]+)\)/g;
    let match;
    while ((match = mdRegex.exec(content)) !== null) {
      urls.add(match[1]);
    }
    const plainRegex = /(https?:\/\/[^\s)]+)/g;
    while ((match = plainRegex.exec(content)) !== null) {
      urls.add(match[1]);
    }
    return Array.from(urls);
  }

  private parseBase64ImagesFromContent(content?: string): string[] {
    if (!content) return [];
    const urls = new Set<string>();
    const dataRegex = /(data:image\/[a-zA-Z+]+;base64,[a-zA-Z0-9+/=]+)/g;
    let match;
    while ((match = dataRegex.exec(content)) !== null) {
      urls.add(match[1]);
    }
    return Array.from(urls);
  }

  async submitText2Image(scene: Scene, globalStyle: string): Promise<{ remoteTaskId: string; payload: any }> {
    const provider = this.getProvider();
    const systemPrompt = this.settings.text2imageSystemPrompt;
    const finalPrompt = `${scene.prompt}${globalStyle ? `\n${globalStyle}` : ''}${scene.stylePrompt ? `\n${scene.stylePrompt}` : ''}`.trim();

    const referencedRoles = (this.settings.globalRoles || []).filter(role => role.name && role.imagePath && finalPrompt.includes(role.name));

    if (provider === 'google') {
      const parts = [
        {
          text: `${systemPrompt ? `${systemPrompt}\n` : ''}${finalPrompt}`
        },
        ...referencedRoles.map(role => ({
          inlineData: {
            mimeType: filePathMime(role.imagePath),
            data: readFileAsBase64(role.imagePath)
          }
        }))
      ];
      const payload = {
        contents: [{ parts }],
        generationConfig: {
          responseModalities: ['IMAGE'],
          imageConfig: { aspectRatio: this.settings.text2imageSize || '1:1' }
        },
        ...this.settings.extraParamsText2Image
      };
      const modelName = this.settings.text2imageModel.startsWith('models/')
        ? this.settings.text2imageModel
        : `models/${this.settings.text2imageModel}`;
      const base = (this.settings.baseUrl || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
      const url = `${base}/${modelName}:generateContent`;
      const sanitizedPayload = JSON.parse(JSON.stringify(payload));
      if (sanitizedPayload?.contents?.[0]?.parts) {
        sanitizedPayload.contents[0].parts = sanitizedPayload.contents[0].parts.map((p: any) =>
          p?.inlineData?.data ? { ...p, inlineData: { ...p.inlineData, data: `${p.inlineData.data.slice(0, 10)}...<omitted>` } } : p
        );
      }
      console.log('[openai] submitText2Image (google) url=', url);
      console.log('[openai] submitText2Image (google) headers=', { 'x-goog-api-key': this.settings.apiKey, 'Content-Type': 'application/json' });
      console.log('[openai] submitText2Image (google) body=', JSON.stringify(sanitizedPayload, null, 2));
      const response = await axios.post(url, payload, {
        headers: { 'x-goog-api-key': this.settings.apiKey, 'Content-Type': 'application/json' }
      });
      const respSanitized = JSON.parse(JSON.stringify(response.data || {}));
      const candidates = respSanitized?.candidates || [];
      candidates.forEach((c: any) => {
        if (c?.content?.parts) {
          c.content.parts = c.content.parts.map((p: any) =>
            p?.inlineData?.data ? { ...p, inlineData: { ...p.inlineData, data: `${p.inlineData.data.slice(0, 10)}...<omitted>` } } : p
          );
        }
      });
      console.log('[openai] submitText2Image (google) status', response.status);
      console.log('[openai] submitText2Image (google) response', JSON.stringify(respSanitized, null, 2));
      const partsResp = response.data?.candidates?.[0]?.content?.parts || [];
      const base64Images: string[] = [];
      partsResp.forEach((p: any) => {
        if (p?.inlineData?.data) {
          const mime = p.inlineData.mimeType || 'image/png';
          base64Images.push(`data:${mime};base64,${p.inlineData.data}`);
        }
      });
      if (base64Images.length) {
        console.log('[openai] submitText2Image base64 (truncated)=', base64Images.map(b => `${b.slice(0, 30)}...`));
      }
      return { remoteTaskId: 'sync', payload, base64Images };
    }

    const referencedImages =
      referencedRoles.map(role => ({
        type: 'image_url',
        image_url: { url: toDataUrl(role.imagePath) }
      })) || [];

    const messages = [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: [
          { type: 'text', text: finalPrompt },
          ...referencedImages
        ]
      }
    ];

    const payload = {
      model: this.settings.text2imageModel,
      stream: false,
      n: this.settings.text2imageCount ?? 1,
      size: this.settings.text2imageSize ?? '1:1',
      messages,
      ...this.settings.extraParamsText2Image
    };
    const url = buildUrl(this.settings.baseUrl, '/chat/completions');
    console.log('[openai] submitText2Image url=', url);
    console.log('[openai] submitText2Image headers=', {
      Authorization: `Bearer ${this.settings.apiKey}`,
      Accept: 'application/json',
      'Content-Type': 'application/json'
    });
    const pretty = {
      ...payload,
      messages: payload.messages?.map((m: any) => ({
        ...m,
        content: Array.isArray(m.content)
          ? m.content.map((c: any) =>
              c.type === 'image_url' && c.image_url?.url
                ? { ...c, image_url: { url: `${c.image_url.url.slice(0, 30)}...<omitted>` } }
                : c
            )
          : m.content
      }))
    };
    console.log('[openai] submitText2Image body=', JSON.stringify(pretty, null, 2));
    const response = await axios.post(
      url,
      payload,
      { headers: { Authorization: `Bearer ${this.settings.apiKey}`, Accept: 'application/json', 'Content-Type': 'application/json' } }
      );
    const sanitizeContent = (content?: string) => {
      if (!content) return content;
      return content.replace(/(data:image\/[a-zA-Z+]+;base64,)[A-Za-z0-9+/=]+/g, (_m, p1) => `${p1}...<omitted>`);
    };
    const sanitizedData = JSON.parse(JSON.stringify(response.data || {}));
    if (sanitizedData?.data?.length) {
      sanitizedData.data = sanitizedData.data.map((item: any) =>
        item?.b64_json ? { ...item, b64_json: `${item.b64_json.slice(0, 30)}...<omitted>` } : item
      );
    }
    if (sanitizedData?.choices?.length) {
      sanitizedData.choices = sanitizedData.choices.map((c: any) => ({
        ...c,
        message: c?.message?.content
          ? { ...c.message, content: sanitizeContent(c.message.content) }
          : c.message
      }));
    }
    console.log('[openai] submitText2Image status', response.status);
    console.log('[openai] submitText2Image response', JSON.stringify(sanitizedData, null, 2));
    const remoteTaskId = 'sync';
    const content = response.data?.choices?.[0]?.message?.content as string | undefined;
    const urls = this.parseImageUrlsFromContent(content);
    const base64Images: string[] = [];
    if (response.data?.data?.length) {
      response.data.data.forEach((item: any) => {
        if (item?.url) urls.push(item.url);
        if (item?.b64_json) base64Images.push(`data:image/png;base64,${item.b64_json}`);
      });
    }
    // 如果 baseUrl 不是 apicore，优先使用 base64
    const useBase64 = this.getProvider() !== 'apicore';
    const selectedBase64 = useBase64 && base64Images.length ? base64Images : this.parseBase64ImagesFromContent(content);
    const resultUrls = urls;
    const payloadWithResult = { ...payload, resultUrls, base64Images: selectedBase64 };
    if (useBase64 && selectedBase64.length) {
      console.log('[openai] submitText2Image base64 (truncated)=', selectedBase64.map(b => `${b.slice(0, 30)}...`));
    }
    return { remoteTaskId, payload: payloadWithResult, resultUrls, responseData: response.data, base64Images: selectedBase64 };
  }

  async submitImage2Video(scene: Scene): Promise<{ remoteTaskId: string; payload: any }> {
    const provider = this.getProvider();
    if (provider === 'google') {
      const baseRaw = this.settings.baseUrl && this.settings.baseUrl.includes('googleapis')
        ? this.settings.baseUrl
        : 'https://generativelanguage.googleapis.com/v1beta';
      const base = baseRaw.replace(/\/+$/, '');
      const modelName = this.settings.image2videoModel.startsWith('models/')
        ? this.settings.image2videoModel
        : `models/${this.settings.image2videoModel}`;
      const url = `${base}/${modelName}:predictLongRunning`;
      const baseImage = scene.inputImagePath ? readFileAsBase64(scene.inputImagePath) : undefined;
      const instance: any = { prompt: scene.prompt };
      if (baseImage) {
        instance.image = { mimeType: filePathMime(scene.inputImagePath), bytesBase64Encoded: baseImage };
      }
      const params = { aspectRatio: '9:16', ...(this.settings.extraParamsImage2Video || {}) };
      const payload: any = {
        instances: [instance],
        parameters: params
      };
      const safePayload = JSON.parse(JSON.stringify(payload));
      const img = safePayload?.instances?.[0]?.image;
      if (img?.bytesBase64Encoded) {
        safePayload.instances[0].image.bytesBase64Encoded = `${img.bytesBase64Encoded.slice(0, 10)}...<omitted>`;
      }
      console.log('[openai] submitImage2Video (google)', {
        url,
        headers: { 'x-goog-api-key': this.settings.apiKey, 'Content-Type': 'application/json' },
        body: safePayload
      });
      const response = await axios.post(url, payload, {
        headers: { 'x-goog-api-key': this.settings.apiKey, 'Content-Type': 'application/json' }
      });
      console.log('[openai] submitImage2Video (google) status', response.status);
      const opName = response.data?.name || response.data?.operation?.name;
      console.log('[openai] submitImage2Video (google) operation=', opName);
      const remoteTaskId = response.data?.name || response.data?.operation?.name || response.data?.id;
      return { remoteTaskId, payload };
    }

    const isAicso = provider === 'aicso';
    const defaultAspect = '9:16';
    const baseImage = scene.inputImagePath ? toDataUrl(scene.inputImagePath) : undefined;

    const payload = isAicso
      ? {
          model: this.settings.image2videoModel,
          prompt: scene.prompt,
          images: baseImage ? [baseImage] : [],
          enhance_prompt: true,
          enable_upsample: true,
          aspect_ratio: defaultAspect,
          ...this.settings.extraParamsImage2Video
        }
      : {
          model: this.settings.image2videoModel,
          image: readFileAsBase64(scene.inputImagePath),
          prompt: scene.prompt,
          ...this.settings.extraParamsImage2Video
        };

    const url = isAicso ? buildUrl(this.settings.baseUrl, '/video/create') : buildUrl(this.settings.baseUrl, '/videos');
    console.log('[openai] submitImage2Video', {
      url,
      headers: { Authorization: `Bearer ${this.settings.apiKey}`, Accept: 'application/json', 'Content-Type': 'application/json' },
      body: payload
    });
    const response = await axios.post(
      url,
      payload,
      { headers: { Authorization: `Bearer ${this.settings.apiKey}`, Accept: 'application/json', 'Content-Type': 'application/json' } }
    );
    console.log('[openai] submitImage2Video status', response.status);
    const remoteTaskId = response.data?.task_id ?? response.data?.id;
    return { remoteTaskId, payload };
  }

  async pollTask(taskId: string): Promise<PollResult> {
    const provider = this.getProvider();
    if (provider === 'google') {
      const base = (this.settings.baseUrl || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
      // 路径格式：operations/{operationId}，或者 models/.../operations/{id}
      let opPath: string;
      if (taskId.startsWith('http')) {
        opPath = taskId;
      } else if (taskId.startsWith('operations/')) {
        opPath = `${base}/${taskId}`;
      } else if (taskId.includes('/operations/')) {
        opPath = `${base}/${taskId}`;
      } else {
        opPath = `${base}/operations/${taskId}`;
      }
      console.log('[openai] pollTask (google) opPath=', opPath);
      const response = await axios.get(opPath, {
        headers: { 'x-goog-api-key': this.settings.apiKey },
        params: this.settings.apiKey ? { key: this.settings.apiKey } : undefined,
        validateStatus: () => true
      });
      if (response.status >= 400) {
        console.error('[openai] pollTask (google) status=', response.status, 'data=', response.data);
        return { status: 'failed', errorMessage: `HTTP ${response.status}` };
      }
      const data = response.data ?? {};
      if (!data.done) {
        return { status: 'running' };
      }
      const videoUrl =
        data.response?.generateVideoResponse?.generatedSamples?.[0]?.video?.uri ||
        data.response?.generatedVideos?.[0]?.video?.uri ||
        data.response?.generated_videos?.[0]?.video?.uri ||
        data.response?.videoUrl ||
        data.response?.video_url;
      let finalVideoUrl = videoUrl;
      if (videoUrl && this.settings.apiKey && !videoUrl.includes('key=')) {
        try {
          const u = new URL(videoUrl);
          u.searchParams.set('key', this.settings.apiKey);
          finalVideoUrl = u.toString();
        } catch {
          // ignore URL parse errors
        }
      }
      return {
        status: finalVideoUrl ? 'succeeded' : 'failed',
        videoUrl: finalVideoUrl,
        errorMessage: data.error?.message
      };
    }

    const isAicso = provider === 'aicso';
    const url = isAicso
      ? buildUrl(this.settings.baseUrl, `/video/query?id=${encodeURIComponent(taskId)}`)
      : buildUrl(this.settings.baseUrl, `/tasks/${taskId}`);
    const response = await axios.get(url, {
      headers: { Authorization: `Bearer ${this.settings.apiKey}` }
    });
    const data = response.data ?? {};
    const statusRaw = data.status ?? data.data?.status;
    const status: PollResult['status'] =
      statusRaw === 'succeeded' || statusRaw === 'success' || statusRaw === 'completed'
        ? 'succeeded'
        : statusRaw === 'failed'
        ? 'failed'
        : 'running';

    const videoUrl = data.result?.videoUrl ?? data.videoUrl ?? data.data?.video_url ?? data.video_url;
    const resultUrls = data.result?.output ?? data.resultUrls ?? data.data?.map((d: any) => d.url);

    let finalStatus = status;
    if (finalStatus !== 'failed' && (videoUrl || (resultUrls && resultUrls.length))) {
      finalStatus = 'succeeded';
    }

    const result: PollResult = {
      status: finalStatus,
      progress: data.progress ?? (finalStatus === 'succeeded' ? 100 : undefined),
      resultUrls,
      videoUrl,
      errorMessage: data.error || data.errorMessage,
      revisedPrompt: data.data?.[0]?.revised_prompt ?? data.revised_prompt
    };
    return result;
  }
}
