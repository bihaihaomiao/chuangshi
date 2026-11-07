/** 支持一键生成发布素材包的平台 */
export type PublishPlatformId =
  | 'douyin'
  | 'channels'
  | 'kuaishou'
  | 'xiaohongshu'

export interface PublishPlatformPreset {
  id: PublishPlatformId
  name: string
  /** 标题建议字数上限 */
  titleLimit: number
  /** 描述建议字数上限 */
  descriptionLimit: number
  /** 封面比例说明 */
  coverRatio: string
  /** 平台差异化的发布提示 */
  tips: string[]
}

export interface PublishPackagePayload {
  videoPath: string
  coverPath?: string
  title: string
  description: string
  tags: string[]
  platforms: PublishPlatformId[]
  /** 不传时由主进程弹出目录选择框 */
  outputDir?: string
}

export interface PublishPackagePlatformResult {
  id: PublishPlatformId
  name: string
  dir: string
}

export interface PublishPackageResult {
  success: boolean
  canceled?: boolean
  outputDir?: string
  platforms?: PublishPackagePlatformResult[]
  error?: string
}
