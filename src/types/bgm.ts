/** 背景音乐曲目（主进程扫描/导入后返回给渲染进程） */
export interface BgmTrack {
  id: string
  name: string
  /** 内置曲目 / 用户导入 */
  source: 'builtin' | 'imported'
  /** 供 ffmpeg 混音使用的绝对路径 */
  filePath: string
  /** 供 <audio> 试听的自定义协议地址 */
  previewUrl: string
  size: number
}

/** 导出时传给渲染服务的混音参数 */
export interface BgmRenderOptions {
  filePath: string
  /** 背景音乐音量 0~1 */
  volume: number
  /** 是否循环铺满整段视频 */
  loop: boolean
  /** 结尾淡出秒数 */
  fadeOut: number
  /** 原声（人声）音量 0~1 */
  originalVolume: number
}
