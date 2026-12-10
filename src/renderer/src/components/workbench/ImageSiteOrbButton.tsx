import { Tooltip } from 'antd'
import { getImageSiteUrl } from '../../i18n'

/**
 * 主界面顶部正中的七彩发光圆形按钮，点击在系统默认浏览器打开生图站。
 * 打开地址取 getImageSiteUrl()（国内版为副站 imga.lindongai.cn），与设置页的
 * 生图站入口共用同一出处，不要写死主站地址。
 * 按钮本体为纯图形，不带常驻文字或图标；仅悬停时显示「生图站」tooltip，
 * 并保留 aria-label 供无障碍读取。
 * 外观（居中定位、彩虹渐变、光晕呼吸动画）全部在 base.css 的 .nc-image-site-orb 中定义。
 */
export default function ImageSiteOrbButton() {
  const imageSiteUrl = getImageSiteUrl()
  if (!imageSiteUrl) return null
  return (
    <Tooltip placement="bottom" title="生图站">
      <button
        type="button"
        className="nc-image-site-orb"
        aria-label="去生图站"
        onClick={() => void window.api.openExternal(imageSiteUrl)}
      />
    </Tooltip>
  )
}
