import JSZip from 'jszip'
import { Resvg } from '@resvg/resvg-js'
import { TEMPLATE_PARTS_ZIP_BASE64 } from './templateParts'

const SLIDE_CX = 12192000
const SLIDE_CY = 6858000
const PNG_WIDTH = 2560
const SVG_BLIP_EXT_URI = '{96DAC541-7B7A-43D3-8B79-37D633B846F1}'
const REL_NS = 'http://schemas.openxmlformats.org/package/2006/relationships'
const OFFICE_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const LAYOUT_COUNT = 11

const XML_DECL = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n`

const pad2 = (value: number): string => String(value).padStart(2, '0')

function renderPng(svg: string): Buffer {
  const rendered = new Resvg(svg, {
    fitTo: { mode: 'width', value: PNG_WIDTH },
    font: { loadSystemFonts: true, defaultFontFamily: 'Microsoft YaHei' }
  }).render()
  return Buffer.from(rendered.asPng())
}

function slideXml(pageNo: string): string {
  return (
    XML_DECL +
    `<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="${OFFICE_REL}">` +
    `<p:cSld><p:spTree>` +
    `<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>` +
    `<p:pic><p:nvPicPr><p:cNvPr id="2" name="Picture 1" descr="page-${pageNo}.png"/>` +
    `<p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>` +
    `<p:blipFill><a:blip r:embed="rId2"><a:extLst><a:ext uri="${SVG_BLIP_EXT_URI}">` +
    `<asvg:svgBlip xmlns:asvg="http://schemas.microsoft.com/office/drawing/2016/SVG/main" r:embed="rId3"/>` +
    `</a:ext></a:extLst></a:blip><a:stretch><a:fillRect/></a:stretch></p:blipFill>` +
    `<p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${SLIDE_CX}" cy="${SLIDE_CY}"/></a:xfrm>` +
    `<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>` +
    `</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`
  )
}

function slideRelsXml(pageNo: string): string {
  return (
    XML_DECL +
    `<Relationships xmlns="${REL_NS}">` +
    `<Relationship Id="rId1" Type="${OFFICE_REL}/slideLayout" Target="../slideLayouts/slideLayout7.xml"/>` +
    `<Relationship Id="rId2" Type="${OFFICE_REL}/image" Target="../media/page-${pageNo}.png"/>` +
    `<Relationship Id="rId3" Type="${OFFICE_REL}/image" Target="../media/page-${pageNo}.svg"/>` +
    `</Relationships>`
  )
}

function defaultTextStyle(): string {
  let levels = ''
  for (let level = 1; level <= 9; level += 1) {
    const marL = (level - 1) * 457200
    levels +=
      `<a:lvl${level}pPr marL="${marL}" algn="l" defTabSz="457200" rtl="0" eaLnBrk="1" latinLnBrk="0" hangingPunct="1">` +
      `<a:defRPr sz="1800" kern="1200"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill>` +
      `<a:latin typeface="+mn-lt"/><a:ea typeface="+mn-ea"/><a:cs typeface="+mn-cs"/></a:defRPr></a:lvl${level}pPr>`
  }
  return `<p:defaultTextStyle><a:defPPr><a:defRPr lang="en-US"/></a:defPPr>${levels}</p:defaultTextStyle>`
}

/** presentation.xml.rels rIds: 1 master, 2 presProps, 3 viewProps, 4 theme, 5 tableStyles, 6.. slides. */
const slideRelId = (index: number): number => 5 + index

function presentationXml(pageCount: number): string {
  let slideIds = ''
  for (let i = 1; i <= pageCount; i += 1) {
    slideIds += `<p:sldId id="${256 + i - 1}" r:id="rId${slideRelId(i)}"/>`
  }
  return (
    XML_DECL +
    `<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${OFFICE_REL}" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" saveSubsetFonts="1" autoCompressPictures="0">` +
    `<p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>` +
    `<p:sldIdLst>${slideIds}</p:sldIdLst>` +
    `<p:sldSz cx="${SLIDE_CX}" cy="${SLIDE_CY}" type="screen16x9"/>` +
    `<p:notesSz cx="6858000" cy="9144000"/>` +
    defaultTextStyle() +
    `</p:presentation>`
  )
}

function presentationRelsXml(pageCount: number): string {
  let rels =
    `<Relationship Id="rId1" Type="${OFFICE_REL}/slideMaster" Target="slideMasters/slideMaster1.xml"/>` +
    `<Relationship Id="rId2" Type="${OFFICE_REL}/presProps" Target="presProps.xml"/>` +
    `<Relationship Id="rId3" Type="${OFFICE_REL}/viewProps" Target="viewProps.xml"/>` +
    `<Relationship Id="rId4" Type="${OFFICE_REL}/theme" Target="theme/theme1.xml"/>` +
    `<Relationship Id="rId5" Type="${OFFICE_REL}/tableStyles" Target="tableStyles.xml"/>`
  for (let i = 1; i <= pageCount; i += 1) {
    rels += `<Relationship Id="rId${slideRelId(i)}" Type="${OFFICE_REL}/slide" Target="slides/slide${i}.xml"/>`
  }
  return XML_DECL + `<Relationships xmlns="${REL_NS}">${rels}</Relationships>`
}

function rootRelsXml(): string {
  return (
    XML_DECL +
    `<Relationships xmlns="${REL_NS}">` +
    `<Relationship Id="rId1" Type="${OFFICE_REL}/officeDocument" Target="ppt/presentation.xml"/>` +
    `</Relationships>`
  )
}

function contentTypesXml(pageCount: number): string {
  const main = 'application/vnd.openxmlformats-officedocument.presentationml'
  let xml =
    XML_DECL +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Default Extension="png" ContentType="image/png"/>` +
    `<Default Extension="svg" ContentType="image/svg+xml"/>` +
    `<Override PartName="/ppt/presentation.xml" ContentType="${main}.presentation.main+xml"/>` +
    `<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="${main}.slideMaster+xml"/>`
  for (let i = 1; i <= LAYOUT_COUNT; i += 1) {
    xml += `<Override PartName="/ppt/slideLayouts/slideLayout${i}.xml" ContentType="${main}.slideLayout+xml"/>`
  }
  for (let i = 1; i <= pageCount; i += 1) {
    xml += `<Override PartName="/ppt/slides/slide${i}.xml" ContentType="${main}.slide+xml"/>`
  }
  xml +=
    `<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>` +
    `<Override PartName="/ppt/presProps.xml" ContentType="${main}.presProps+xml"/>` +
    `<Override PartName="/ppt/viewProps.xml" ContentType="${main}.viewProps+xml"/>` +
    `<Override PartName="/ppt/tableStyles.xml" ContentType="${main}.tableStyles+xml"/>` +
    `</Types>`
  return xml
}

async function verifyPptx(buffer: Buffer, pageCount: number): Promise<void> {
  const zip = await JSZip.loadAsync(buffer)
  const names = Object.keys(zip.files)
  const slideNames = names.filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
  const svgNames = names.filter((name) => /^ppt\/media\/page-\d+\.svg$/.test(name))
  let svgBlipCount = 0
  for (const name of slideNames) {
    const xml = await zip.file(name)!.async('string')
    svgBlipCount += xml.split('svgBlip').length - 1
  }
  if (
    slideNames.length !== pageCount ||
    svgNames.length !== pageCount ||
    svgBlipCount !== pageCount
  ) {
    throw new Error(
      `pptx verification failed: slides=${slideNames.length} svg=${svgNames.length} svgBlip=${svgBlipCount} expected=${pageCount}`
    )
  }
}

/**
 * Assemble a PPTX from per-page SVGs: each slide is a full-bleed picture whose
 * PNG is a resvg render and whose vector original rides along as an svgBlip
 * extension (same scheme as the PoC assembler), so PowerPoint can convert the
 * picture back to editable shapes.
 */
export async function buildPptx(svgs: string[]): Promise<Buffer> {
  if (svgs.length === 0) throw new Error('no pages')
  const templateZip = await JSZip.loadAsync(Buffer.from(TEMPLATE_PARTS_ZIP_BASE64, 'base64'))
  const zip = new JSZip()
  for (const [name, file] of Object.entries(templateZip.files)) {
    if (file.dir) continue
    zip.file(name, await file.async('nodebuffer'))
  }
  for (let i = 0; i < svgs.length; i += 1) {
    const svg = svgs[i]
    if (typeof svg !== 'string' || !svg.includes('<svg'))
      throw new Error(`invalid svg for page ${i + 1}`)
    const pageNo = pad2(i + 1)
    let png: Buffer
    try {
      png = renderPng(svg)
    } catch {
      throw new Error(`failed to render page ${i + 1}`)
    }
    zip.file(`ppt/media/page-${pageNo}.png`, png)
    zip.file(`ppt/media/page-${pageNo}.svg`, svg)
    zip.file(`ppt/slides/slide${i + 1}.xml`, slideXml(pageNo))
    zip.file(`ppt/slides/_rels/slide${i + 1}.xml.rels`, slideRelsXml(pageNo))
  }
  zip.file('ppt/presentation.xml', presentationXml(svgs.length))
  zip.file('ppt/_rels/presentation.xml.rels', presentationRelsXml(svgs.length))
  zip.file('_rels/.rels', rootRelsXml())
  zip.file('[Content_Types].xml', contentTypesXml(svgs.length))
  const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
  await verifyPptx(buffer, svgs.length)
  return buffer
}
