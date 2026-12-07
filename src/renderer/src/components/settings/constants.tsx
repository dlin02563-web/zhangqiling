import { t } from '../../i18n'
import type { LlmProviderId } from '../../../../shared/types'
import type { ReactNode } from 'react'
import type { SettingsSectionMeta, SettingsSectionValue } from './types'
import {
  HiCloudArrowDown,
  HiOutlineAdjustmentsHorizontal,
  HiOutlineRectangleStack,
  HiSparkles
} from 'react-icons/hi2'

import deepseekLogo from '../../assets/img/deepseek.png'
import qianwenLogo from '../../assets/img/qianwen.png'
import zhipuLogo from '../../assets/img/zhipu.png'
import mimoLogo from '../../assets/img/mimo.png'
// 厂商图标取自 LobeHub Icons（MIT 许可）的静态 PNG 集。
import openaiLogo from '../../assets/img/openai.png'
import claudeLogo from '../../assets/img/claude.png'
import geminiLogo from '../../assets/img/gemini.png'
import metaLogo from '../../assets/img/meta.png'
import mistralLogo from '../../assets/img/mistral.png'
import grokLogo from '../../assets/img/grok.png'
import cohereLogo from '../../assets/img/cohere.png'
import perplexityLogo from '../../assets/img/perplexity.png'
import moonshotLogo from '../../assets/img/moonshot.png'
import doubaoLogo from '../../assets/img/doubao.png'
import wenxinLogo from '../../assets/img/wenxin.png'
import hunyuanLogo from '../../assets/img/hunyuan.png'
import minimaxLogo from '../../assets/img/minimax.png'
import sparkLogo from '../../assets/img/spark.png'
import baichuanLogo from '../../assets/img/baichuan.png'
import yiLogo from '../../assets/img/yi.png'
import stepfunLogo from '../../assets/img/stepfun.png'

export const SETTINGS_SECTION_ORDER: SettingsSectionValue[] = [
  'general',
  'model',
  'workspace',
  'vector'
]

export const SETTINGS_SECTION_META: Record<SettingsSectionValue, SettingsSectionMeta> = {
  general: {
    value: 'general',
    label: t(($) => $.settings.general),
    title: t(($) => $.settings.general),
    description: t(($) => $.settings.manageAppPreferencesIncludingDesktopNotifications),
    path: '/settings/general',
    icon: <HiOutlineAdjustmentsHorizontal className="h-5 w-5" />
  },
  model: {
    value: 'model',
    label: t(($) => $.settings.languageModels),
    title: t(($) => $.settings.languageModels),
    description: t(($) => $.settings.manageModelServicesAndApiKeys),
    path: '/settings/model',
    icon: <HiSparkles className="h-5 w-5" />
  },
  workspace: {
    value: 'workspace',
    label: t(($) => $.settings.workspace),
    title: t(($) => $.settings.workspace),
    description: t(($) => $.settings.manageLocalPathsWebSourcesDirectoryChangesAndIndexes),
    path: '/settings/workspace',
    icon: <HiOutlineRectangleStack className="h-5 w-5" />
  },
  vector: {
    value: 'vector',
    label: t(($) => $.settings.vectorModels),
    title: t(($) => $.settings.vectorModels),
    description: t(($) => $.settings.downloadLocalEmbeddingModelsForSearchAndKnowledgeRetrieval),
    path: '/settings/vector',
    icon: <HiCloudArrowDown className="h-5 w-5" />
  }
}

const PROVIDER_LOGO_MAP: Partial<Record<LlmProviderId, ReactNode>> = {
  deepseek: <img src={deepseekLogo} alt="DeepSeek" className="w-4 h-4" />,
  dashscope: <img src={qianwenLogo} alt="Qianwen" className="w-4 h-4" />,
  mimo: <img src={mimoLogo} alt="MiMo" className="w-4 h-4" />,
  zhipu: <img src={zhipuLogo} alt="Zhipu" className="w-4 h-4" />
}

export const getProviderLogo = (providerId: LlmProviderId): ReactNode =>
  PROVIDER_LOGO_MAP[providerId] ?? <HiSparkles className="w-4 h-4 text-[var(--notion-text-faint)]" />

const providerLogoImg = (src: string, alt: string): ReactNode => (
  <img src={src} alt={alt} className="w-4 h-4" />
)

/** 按模型名识别厂商图标的规则表（国内外主流模型家族），顺序即优先级。 */
const MODEL_NAME_LOGO_RULES: ReadonlyArray<readonly [RegExp, ReactNode]> = [
  [/deepseek/, providerLogoImg(deepseekLogo, 'DeepSeek')],
  [/qwen|tongyi|qwq/, providerLogoImg(qianwenLogo, 'Qwen')],
  [/glm|chatglm|zhipu/, providerLogoImg(zhipuLogo, 'Zhipu')],
  [/mimo/, providerLogoImg(mimoLogo, 'MiMo')],
  [/claude|anthropic/, providerLogoImg(claudeLogo, 'Claude')],
  [/gemini|gemma/, providerLogoImg(geminiLogo, 'Gemini')],
  [
    /gpt|chatgpt|openai|dall-e|sora|(^|[^a-z0-9])o[134]([^a-z0-9]|$)/,
    providerLogoImg(openaiLogo, 'OpenAI')
  ],
  [/grok/, providerLogoImg(grokLogo, 'Grok')],
  [/llama/, providerLogoImg(metaLogo, 'Meta')],
  [/mistral|mixtral|codestral|magistral/, providerLogoImg(mistralLogo, 'Mistral')],
  [/cohere/, providerLogoImg(cohereLogo, 'Cohere')],
  [/perplexity|sonar/, providerLogoImg(perplexityLogo, 'Perplexity')],
  [/kimi|moonshot/, providerLogoImg(moonshotLogo, 'Moonshot')],
  [/doubao/, providerLogoImg(doubaoLogo, 'Doubao')],
  [/ernie|wenxin/, providerLogoImg(wenxinLogo, 'Wenxin')],
  [/hunyuan/, providerLogoImg(hunyuanLogo, 'Hunyuan')],
  [/minimax|abab/, providerLogoImg(minimaxLogo, 'MiniMax')],
  [/spark/, providerLogoImg(sparkLogo, 'Spark')],
  [/baichuan/, providerLogoImg(baichuanLogo, 'Baichuan')],
  [/(^|[^a-z0-9])yi[-_. ]|yi-large|yi-lightning|yi-medium|yi-spark/, providerLogoImg(yiLogo, 'Yi')],
  [/stepfun/, providerLogoImg(stepfunLogo, 'StepFun')]
]

/** 自定义接口的模型没有目录图标时，按模型名兜底识别厂商图标；认不出返回 null。 */
export const getModelNameLogo = (modelId: string): ReactNode | null => {
  const normalized = String(modelId || '')
    .trim()
    .toLowerCase()
  if (!normalized) return null
  for (const [pattern, logo] of MODEL_NAME_LOGO_RULES) {
    if (pattern.test(normalized)) return logo
  }
  return null
}
