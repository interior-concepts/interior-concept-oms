'use client'

import { Document, Page, StyleSheet, Text, View, Image, Font } from '@react-pdf/renderer'

const getBaseUrl = () => {
  if (typeof window !== 'undefined') return window.location.origin
  return 'https://interiorconcepts.com'
}

Font.register({
  family: 'Noto Sans Bengali',
  fonts: [
    { src: `${getBaseUrl()}/fonts/NotoSansBengali-Regular.ttf` },
    { src: `${getBaseUrl()}/fonts/NotoSansBengali-Regular.ttf`, fontStyle: 'italic' },
    { src: `${getBaseUrl()}/fonts/NotoSansBengali-Bold.ttf`, fontWeight: 'bold' },
    { src: `${getBaseUrl()}/fonts/NotoSansBengali-Bold.ttf`, fontWeight: 'bold', fontStyle: 'italic' },
  ],
})

Font.registerHyphenationCallback((word: string) => [word])

import type { QuotationDraftContent, QuotationTotals } from '@/lib/quotation-types'
import {
  buildDetailFloorSummaries,
  formatDetailAmount,
  formatDetailQtyCell,
  formatDetailTotalCell,
  formatDetailUnitPriceCell,
  isPackageLine,
  isRateOnlyLine,
} from '@/lib/detail-quotation-format'
import { amountInWordsTaka } from '@/lib/number-to-words'

const PRIMARY = '#182b31'
const GOLD = '#a57c00'
const GOLD_SOFT = '#fbf6e8'
const SURFACE = '#f4f7f8'
const SURFACE_ALT = '#fafbfc'
const AREA_BG = '#e8eff0'
const BORDER = '#d8e1e4'
const TEXT_DARK = '#11181c'
const TEXT_MUTED = '#526066'

const PAGE_SIDE_PADDING = 16
const BDT_SYMBOL = '৳'
const DETAIL_ROW_LINE_HEIGHT = 1.18
const DETAIL_ROW_VERTICAL_PADDING = 3.5

const styles = StyleSheet.create({
  page: {
    paddingTop: 94,
    paddingBottom: 108,
    paddingLeft: PAGE_SIDE_PADDING,
    paddingRight: PAGE_SIDE_PADDING,
    fontFamily: 'Noto Sans Bengali',
    fontSize: 9,
    color: TEXT_DARK,
    backgroundColor: '#ffffff',
    lineHeight: 1.4,
  },
  detailPage: {
    paddingTop: 94,
    paddingBottom: 108,
    paddingLeft: PAGE_SIDE_PADDING,
    paddingRight: PAGE_SIDE_PADDING,
    fontFamily: 'Noto Sans Bengali',
    fontSize: 9,
    color: TEXT_DARK,
    backgroundColor: '#ffffff',
    lineHeight: 1.4,
  },
  bold: {
    fontWeight: 'bold',
    color: TEXT_DARK,
  },

  // Header
  header: {
    position: 'absolute',
    top: 14,
    left: PAGE_SIDE_PADDING,
    right: PAGE_SIDE_PADDING,
    height: 70,
  },
  headerTopBar: {
    flexDirection: 'row',
    height: 3,
    marginBottom: 8,
  },
  headerTopBarPrimary: {
    flexGrow: 1,
    backgroundColor: PRIMARY,
  },
  headerTopBarGold: {
    width: 72,
    backgroundColor: GOLD,
  },
  headerPattern: {
    position: 'absolute',
    top: 3,
    left: 0,
    right: 0,
    height: 60,
    opacity: 0.05,
  },
  headerMainRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 8,
    borderBottomWidth: 0.75,
    borderBottomColor: BORDER,
  },
  headerRight: {
    alignItems: 'flex-end',
  },
  docBadge: {
    backgroundColor: GOLD_SOFT,
    borderWidth: 0.75,
    borderColor: GOLD,
    borderRadius: 3,
    paddingVertical: 2,
    paddingHorizontal: 8,
    marginBottom: 4,
  },
  docBadgeText: {
    fontSize: 7.5,
    fontWeight: 'bold',
    color: GOLD,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
  },
  metaLabel: {
    fontSize: 6.5,
    color: TEXT_MUTED,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  metaValue: {
    fontSize: 9.5,
    color: PRIMARY,
    fontWeight: 'bold',
    textAlign: 'right',
  },

  // Client & Intro
  clientCard: {
    backgroundColor: SURFACE,
    borderLeftWidth: 3,
    borderLeftColor: GOLD,
    borderTopWidth: 0.5,
    borderRightWidth: 0.5,
    borderBottomWidth: 0.5,
    borderTopColor: BORDER,
    borderRightColor: BORDER,
    borderBottomColor: BORDER,
    borderRadius: 3,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  clientLabel: {
    fontSize: 7,
    color: GOLD,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 1.2,
    marginBottom: 3,
  },
  clientName: {
    fontSize: 12.5,
    fontWeight: 'bold',
    color: PRIMARY,
    marginBottom: 2,
    lineHeight: 1.25,
  },
  clientAddress: {
    fontSize: 9.5,
    color: TEXT_MUTED,
    lineHeight: 1.4,
  },
  subjectBox: {
    marginBottom: 10,
    paddingBottom: 6,
    borderBottomWidth: 0.5,
    borderBottomColor: BORDER,
  },
  metaText: {
    fontSize: 9.5,
    color: TEXT_MUTED,
    marginBottom: 3,
  },

  // Section Banner
  sectionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: SURFACE,
    borderLeftWidth: 3.5,
    borderLeftColor: GOLD,
    borderBottomWidth: 1,
    borderBottomColor: PRIMARY,
    paddingVertical: 7,
    paddingHorizontal: 10,
    marginTop: 10,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: 'bold',
    color: PRIMARY,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
  },

  // Table
  tableWrapper: {
    width: '100%',
  },
  tHead: {
    flexDirection: 'row',
    backgroundColor: PRIMARY,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
  },
  thCol: {
    fontSize: 8.5,
    fontWeight: 'bold',
    color: '#ffffff',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRightWidth: 0.5,
    borderRightColor: '#2d474f',
  },
  thColLast: {
    borderRightWidth: 0,
  },
  summaryThCol: {
    borderRightWidth: 0,
  },
  tRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderLeftWidth: 0.75,
    borderRightWidth: 0.75,
    borderBottomWidth: 0.5,
    borderColor: BORDER,
  },
  tRowAlt: {
    backgroundColor: SURFACE_ALT,
  },
  tdCol: {
    fontSize: 9.5,
    lineHeight: DETAIL_ROW_LINE_HEIGHT,
    paddingTop: 6,
    paddingBottom: 6,
    paddingHorizontal: 4,
    borderRightWidth: 0.5,
    borderRightColor: BORDER,
    color: TEXT_DARK,
  },
  tdColLast: {
    borderRightWidth: 0,
  },

  // Columns Detail
  wSl: { width: '6%', textAlign: 'center' },
  wName: { width: '16%' },
  wMats: { width: '44%' },
  wQty: { width: '10%', textAlign: 'center' },
  wPrice: { width: '12%', textAlign: 'right' },
  wTotal: { width: '12%', textAlign: 'right' },

  // Columns Summary
  wSumName: { width: '72%', paddingLeft: 10 },
  wSumTotal: { width: '22%', textAlign: 'right' },
  summaryFloorRow: { backgroundColor: SURFACE },
  summaryAreaName: { paddingLeft: 18, color: TEXT_MUTED },
  summaryTdCol: { borderRightWidth: 0 },

  // Area & Totals
  areaTitleRow: {
    backgroundColor: AREA_BG,
    borderLeftWidth: 3,
    borderLeftColor: GOLD,
    borderRightWidth: 0.75,
    borderRightColor: BORDER,
    borderBottomWidth: 0.5,
    borderColor: BORDER,
    paddingVertical: 5,
    paddingHorizontal: 8,
  },
  areaTitleText: {
    fontSize: 9.5,
    fontWeight: 'bold',
    color: PRIMARY,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
  },
  areaTotalRow: {
    backgroundColor: GOLD_SOFT,
    borderBottomWidth: 0.75,
    borderColor: BORDER,
  },
  areaTotalLabel: {
    textAlign: 'right',
    color: PRIMARY,
  },
  packageBadge: {
    alignSelf: 'center',
    borderRadius: 8,
    backgroundColor: GOLD_SOFT,
    borderWidth: 0.5,
    borderColor: GOLD,
    color: GOLD,
    fontSize: 7,
    fontWeight: 'bold',
    paddingVertical: 1.5,
    paddingHorizontal: 5,
    textTransform: 'uppercase',
  },

  // Totals
  grandTotalBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: PRIMARY,
    paddingVertical: 8,
    paddingHorizontal: 8,
    marginTop: 8,
    borderRadius: 2,
  },
  grandTotalSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: SURFACE,
    borderWidth: 0.75,
    borderColor: BORDER,
    paddingVertical: 6,
    paddingHorizontal: 8,
    marginTop: 5,
  },
  grandTotalSubLabel: {
    width: '78%',
    textAlign: 'right',
    paddingRight: 10,
    fontWeight: 'bold',
    fontSize: 9,
    color: PRIMARY,
  },
  grandTotalSubValue: {
    width: '22%',
    textAlign: 'right',
    fontWeight: 'bold',
    fontSize: 9.5,
    color: PRIMARY,
  },
  grandTotalLabel: {
    width: '78%',
    textAlign: 'right',
    paddingRight: 10,
    fontWeight: 'bold',
    fontSize: 9.5,
    color: '#ffffff',
    letterSpacing: 0.6,
  },
  grandTotalValue: {
    width: '22%',
    textAlign: 'right',
    fontWeight: 'bold',
    fontSize: 10.5,
    color: '#ffffff',
  },
  inWordsBox: {
    backgroundColor: SURFACE,
    borderLeftWidth: 2.5,
    borderLeftColor: GOLD,
    paddingVertical: 5,
    paddingHorizontal: 10,
    marginTop: 6,
  },
  inWords: {
    fontSize: 9,
    color: PRIMARY,
    fontFamily: 'Noto Sans Bengali',
    fontWeight: 'bold',
  },

  // Footer
  footerFixed: {
    position: 'absolute',
    bottom: 14,
    left: PAGE_SIDE_PADDING,
    right: PAGE_SIDE_PADDING,
    paddingTop: 6,
    backgroundColor: '#ffffff',
  },
  footerDivider: {
    height: 1.2,
    backgroundColor: GOLD,
    marginBottom: 7,
  },
  footerText: {
    fontSize: 7,
    color: TEXT_MUTED,
  },
  footerMeta: {
    fontSize: 6,
    color: '#7f8c90',
    marginTop: 4,
  },

  // Materials
  matText: {
    fontSize: 8.5,
    color: '#3c484d',
    lineHeight: DETAIL_ROW_LINE_HEIGHT,
    marginBottom: 0,
  },
  matCell: {
    lineHeight: DETAIL_ROW_LINE_HEIGHT,
  },

  // Terms & Signatures
  termBlock: {
    marginBottom: 10,
    paddingLeft: 8,
    borderLeftWidth: 2,
    borderLeftColor: GOLD,
  },
  termCard: {
    width: '48.5%',
    backgroundColor: SURFACE,
    borderWidth: 0.5,
    borderColor: BORDER,
    borderTopWidth: 2,
    borderTopColor: PRIMARY,
    borderRadius: 2,
    padding: 10,
  },
  termTitle: {
    fontSize: 9.5,
    fontWeight: 'bold',
    color: PRIMARY,
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  termContent: {
    fontSize: 9,
    color: TEXT_MUTED,
    lineHeight: 1.45,
  },
  drawingAlert: {
    backgroundColor: '#fdf2f2',
    borderLeftWidth: 3,
    borderLeftColor: '#c62828',
    paddingVertical: 7,
    paddingHorizontal: 10,
    marginTop: 10,
  },
  sigBox: {
    width: 175,
  },
  sigLine: {
    width: '100%',
    borderTopWidth: 1,
    borderTopColor: PRIMARY,
    paddingTop: 5,
  },
})

const formatDateString = (dateString: string) => {
  if (!dateString) return 'N/A'
  try {
    if (/^\d{1,2}-\d{1,2}-\d{4}$/.test(dateString.trim())) {
      const [d, m, y] = dateString.trim().split('-').map(Number)
      const dateObj = new Date(y, m - 1, d)
      if (!isNaN(dateObj.getTime())) {
        return new Intl.DateTimeFormat('en-GB', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        }).format(dateObj)
      }
    }
    const timestamp = Date.parse(dateString)
    if (isNaN(timestamp)) return dateString
    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date(timestamp))
  } catch {
    return dateString
  }
}

const WatermarkBackground = () => (
  <View
    style={{
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      justifyContent: 'center',
      alignItems: 'center',
      zIndex: -1,
      opacity: 0.04,
    }}
    fixed
  >
    <Image src={`${getBaseUrl()}/Logo/interior-concept-icon-light.png`} style={{ width: 380, height: 380 }} />
  </View>
)

const GlobalHeader = ({ date }: { date: string }) => {
  const formattedDate = formatDateString(date)

  return (
    <View style={styles.header} fixed>
      <View style={styles.headerTopBar}>
        <View style={styles.headerTopBarPrimary} />
        <View style={styles.headerTopBarGold} />
      </View>
      <Image src={`${getBaseUrl()}/backgrounddata.svg`} style={styles.headerPattern} />
      <View style={styles.headerMainRow}>
        <View style={{ flex: 1 }}>
          <Image src={`${getBaseUrl()}/Logo/interior-concept-logobg-removed.png`} style={{ width: 148 }} />
        </View>
        <View style={styles.headerRight}>
          <View style={styles.docBadge}>
            <Text style={styles.docBadgeText}>Quotation</Text>
          </View>
          <Text style={styles.metaLabel}>Quotation Date</Text>
          <Text style={styles.metaValue}>{formattedDate}</Text>
        </View>
      </View>
    </View>
  )
}

const ClientInfoBlock = ({ clientName, clientAddress }: { clientName: string; clientAddress: string | null }) => (
  <View style={styles.clientCard}>
    <Text style={styles.clientLabel}>Prepared For</Text>
    <Text style={styles.clientName}>{clientName}</Text>
    {clientAddress ? <Text style={styles.clientAddress}>{clientAddress}</Text> : null}
  </View>
)

function formatDownloadDateTime(value: string | null | undefined) {
  if (!value) return 'Not generated yet'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date)
}

function getDetailFloorSqft(entry: ReturnType<typeof buildDetailFloorSummaries>[number]) {
  return Math.round(
    entry.lines.reduce((lineSum, line) => {
      if (line.unit !== 'sqft' || isPackageLine(line) || line.quantity <= 0) return lineSum
      return lineSum + line.quantity
    }, 0),
  )
}

function getDetailAreaSqft(lines: QuotationDraftContent['lineItems']) {
  return Math.round(
    lines.reduce((lineSum, line) => {
      if (line.unit !== 'sqft' || isPackageLine(line) || line.quantity <= 0) return lineSum
      return lineSum + line.quantity
    }, 0),
  )
}

function getDetailAreaTotal(lines: QuotationDraftContent['lineItems']) {
  return lines.reduce((lineSum, line) => lineSum + line.amount, 0)
}

const formatDetailCurrency = (value: number) => `${BDT_SYMBOL} ${formatDetailAmount(value)}`
const formatDetailTableAmount = (value: number) => formatDetailAmount(value)

function formatDetailUnitPriceCurrency(line: QuotationDraftContent['lineItems'][number]) {
  if (isRateOnlyLine(line)) return `---- ${formatDetailTableAmount(line.rate)} ----`
  if (line.rate <= 0) return formatDetailUnitPriceCell(line)
  return formatDetailTableAmount(line.rate)
}

function formatDetailTotalCurrency(line: QuotationDraftContent['lineItems'][number]) {
  if (isRateOnlyLine(line)) return formatDetailTotalCell(line)
  return formatDetailTableAmount(line.amount)
}

const FooterFixed = ({ content }: { content: QuotationDraftContent }) => (
  <View style={styles.footerFixed} fixed>
    <View style={styles.footerDivider} />
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <View style={{ width: '55%' }}>
        <Text style={[styles.footerText, { color: PRIMARY, fontWeight: 'bold', marginBottom: 2, fontSize: 8 }]}>
          Interior Concepts Studio
        </Text>
        <Text style={styles.footerText}>
          174/1, South Badda Lake View Road, Gulshan-1, Dhaka-1212, Bangladesh
        </Text>
      </View>
      <View style={{ width: '45%', alignItems: 'flex-end' }}>
        <Text style={styles.footerText}>+880 1334-935530  |  +880 1334-935531</Text>
        <Text style={[styles.footerText, { color: PRIMARY, fontWeight: 'bold', marginTop: 1 }]}>
          interiorconceptsstudio.com
        </Text>
        <Text style={[styles.footerText, { marginTop: 2 }]}>© 2026 All rights reserved.</Text>
      </View>
    </View>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
      <Text style={[styles.footerMeta, { marginTop: 0, textAlign: 'left' }]}>
        Quotation Code: {content.quotationCode ?? 'Not generated yet'}
      </Text>
      <Text style={[styles.footerMeta, { marginTop: 0, textAlign: 'right' }]}>
        Generated: {formatDownloadDateTime(content.downloadedAt)}
      </Text>
    </View>
  </View>
)

function softWrapPdfText(value: string | null | undefined, chunkSize = 24) {
  if (!value) return ''
  return value
    .split(/(\s+)/)
    .map((part) => {
      if (/^\s+$/.test(part) || part.length <= chunkSize) return part
      const chunks = part.match(new RegExp(`.{1,${chunkSize}}`, 'g')) ?? [part]
      return chunks.join('\u200B')
    })
    .join('')
}

function splitPdfTableLines(value: string | null | undefined, lineLength: number) {
  const text = (value ?? '').trim()
  if (!text) return ['']

  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .flatMap((line) => {
      const words = line.split(/\s+/)
      const output: string[] = []
      let current = ''

      words.forEach((word) => {
        const wordParts = word.match(new RegExp(`.{1,${lineLength}}`, 'g')) ?? [word]

        wordParts.forEach((part) => {
          if (!current) {
            current = part
            return
          }

          if (`${current} ${part}`.length > lineLength) {
            output.push(current)
            current = part
            return
          }

          current = `${current} ${part}`
        })
      })

      if (current) output.push(current)
      return output.length > 0 ? output : ['']
    })
}

function SingleMaterialLine({ text }: { text: string }) {
  if (!text) return <Text wrap={false} style={styles.matText}>—</Text>
  const match = text.match(/^(\d{2}\.[^:]+:|[^:*]+:|\*[^:]+:)/)
  const isWithoutWiring =
    text.toLowerCase().includes('without supplying wiring') || text.toLowerCase().includes('without suppling wiring')
  if (!match) {
    return (
      <Text wrap={false} style={styles.matText}>
        <Text style={isWithoutWiring ? styles.bold : {}}>{softWrapPdfText(text)}</Text>
      </Text>
    )
  }
  const prefix = match[1]
  const rest = text.substring(prefix.length)
  return (
    <Text wrap={false} style={styles.matText}>
      <Text style={styles.bold}>{softWrapPdfText(prefix)}</Text>
      <Text style={isWithoutWiring ? styles.bold : {}}>{softWrapPdfText(rest)}</Text>
    </Text>
  )
}

export function PlaygroundDetailQuotationDocument({
  clientName,
  clientAddress,
  content,
  totals,
  agreementSummary,
}: {
  clientName: string
  clientAddress: string | null
  content: QuotationDraftContent
  totals: QuotationTotals
  agreementSummary?: {
    originalQuotationTotal: number
    honoredAmount: number
    totalAmount: number
  }
}) {
  const floorSummaries = buildDetailFloorSummaries(content)
  const cleanIntro = (content.introLetter || '').replace('Dear Sir,\n', '').replace('Dear Sir,', '').trim()

  const getAreaGroups = (entry: ReturnType<typeof buildDetailFloorSummaries>[number]) => {
    const floorAreas = [...(content.areas ?? [])]
      .filter((area) => area.floorId === entry.floor.id)
      .sort((a, b) => a.sortOrder - b.sortOrder)

    const unassignedLines = entry.lines.filter((line) => !line.areaId)
    if (floorAreas.length === 0) return [{ id: `general-${entry.floor.id}`, name: 'General Area', lines: entry.lines }]

    return [
      { id: `general-${entry.floor.id}`, name: 'General Area', lines: unassignedLines },
      ...floorAreas.map((area) => ({
        id: area.id,
        name: area.name || 'Area',
        lines: entry.lines.filter((line) => line.areaId === area.id),
      })),
    ].filter((area) => area.lines.length > 0)
  }

  return (
    <Document>
      {/* SUMMARY PAGE */}
      <Page size="A4" style={styles.page}>
        <WatermarkBackground />
        <GlobalHeader date={content.quotationDate ?? ''} />

        <ClientInfoBlock clientName={clientName} clientAddress={clientAddress} />

        {content.summarySubject ? (
          <View style={styles.subjectBox}>
            <Text style={{ fontSize: 9.5, color: TEXT_DARK }}>
              <Text style={[styles.bold, { color: PRIMARY }]}>Subject: </Text>
              {content.summarySubject}
            </Text>
          </View>
        ) : null}

        {cleanIntro ? (
          <View style={{ marginBottom: 14 }}>
            <Text style={[styles.metaText, styles.bold, { color: PRIMARY }]}>Dear Sir,</Text>
            <Text style={[styles.metaText, { textAlign: 'justify', lineHeight: 1.5 }]}>{cleanIntro}</Text>
          </View>
        ) : null}

        <View style={styles.sectionBanner}>
          <Text style={styles.sectionTitle}>Project Summary</Text>
        </View>

        <View style={styles.tableWrapper}>
          <View style={styles.tHead} fixed>
            <Text style={[styles.thCol, styles.summaryThCol, styles.wSl]}>SL</Text>
            <Text style={[styles.thCol, styles.summaryThCol, styles.wSumName]}>Description</Text>
            <Text style={[styles.thCol, styles.summaryThCol, styles.wSumTotal, styles.thColLast]}>
              Amount ({BDT_SYMBOL})
            </Text>
          </View>
          {floorSummaries.map((entry, index) => (
            <View key={entry.floor.id}>
              <View style={[styles.tRow, styles.summaryFloorRow]}>
                <Text style={[styles.tdCol, styles.summaryTdCol, styles.wSl, styles.bold]}>
                  {String(index + 1).padStart(2, '0')}
                </Text>
                <Text style={[styles.tdCol, styles.summaryTdCol, styles.wSumName, styles.bold, { color: PRIMARY }]}>
                  {softWrapPdfText(entry.floor.name)}
                </Text>
                <Text
                  style={[
                    styles.tdCol,
                    styles.summaryTdCol,
                    styles.wSumTotal,
                    styles.tdColLast,
                    styles.bold,
                    { color: PRIMARY },
                  ]}
                >
                  {formatDetailTableAmount(entry.total)}
                </Text>
              </View>
              {getAreaGroups(entry).map((area) => (
                <View key={`${entry.floor.id}-${area.id}`} style={styles.tRow}>
                  <Text style={[styles.tdCol, styles.summaryTdCol, styles.wSl]} />
                  <Text style={[styles.tdCol, styles.summaryTdCol, styles.wSumName, styles.summaryAreaName]}>
                    {softWrapPdfText(area.name)}
                  </Text>
                  <Text style={[styles.tdCol, styles.summaryTdCol, styles.wSumTotal, styles.tdColLast]}>
                    {formatDetailTableAmount(getDetailAreaTotal(area.lines))}
                  </Text>
                </View>
              ))}
            </View>
          ))}
        </View>

        {agreementSummary ? (
          <>
            <View style={styles.grandTotalSubRow}>
              <Text style={styles.grandTotalSubLabel}>TOTAL</Text>
              <Text style={styles.grandTotalSubValue}>{formatDetailCurrency(agreementSummary.originalQuotationTotal)}</Text>
            </View>
            <View style={styles.grandTotalSubRow}>
              <Text style={styles.grandTotalSubLabel}>HONORED AMOUNT</Text>
              <Text style={styles.grandTotalSubValue}>{formatDetailCurrency(agreementSummary.honoredAmount)}</Text>
            </View>
            <View style={styles.grandTotalBox}>
              <Text style={styles.grandTotalLabel}>GRAND TOTAL</Text>
              <Text style={styles.grandTotalValue}>{formatDetailCurrency(agreementSummary.totalAmount)}</Text>
            </View>
            <View style={styles.inWordsBox}>
              <Text style={styles.inWords}>In Words: {amountInWordsTaka(agreementSummary.totalAmount)}</Text>
            </View>
          </>
        ) : (
          <>
            <View style={styles.grandTotalBox}>
              <Text style={styles.grandTotalLabel}>GRAND TOTAL</Text>
              <Text style={styles.grandTotalValue}>{formatDetailCurrency(totals.grandTotal)}</Text>
            </View>
            <View style={styles.inWordsBox}>
              <Text style={styles.inWords}>In Words: {amountInWordsTaka(totals.grandTotal)}</Text>
            </View>
          </>
        )}

        <FooterFixed content={content} />
      </Page>

      {/* DETAIL PAGES */}
      {(() => {
        let globalSerial = 0
        return floorSummaries.map((entry) => (
          <Page key={entry.floor.id} size="A4" style={styles.detailPage}>
            <WatermarkBackground />
            <GlobalHeader date={content.quotationDate ?? ''} />

            <View style={styles.sectionBanner}>
              <Text style={styles.sectionTitle}>{softWrapPdfText(entry.floor.name)}</Text>
            </View>

            <View style={styles.tableWrapper}>
              <View style={styles.tHead} fixed>
                <Text style={[styles.thCol, styles.wSl]}>SL</Text>
                <Text style={[styles.thCol, styles.wName]}>Name</Text>
                <Text style={[styles.thCol, styles.wMats]}>Materials</Text>
                <Text style={[styles.thCol, styles.wQty]}>Qty/Sft</Text>
                <Text style={[styles.thCol, styles.wPrice]}>U/P ({BDT_SYMBOL})</Text>
                <Text style={[styles.thCol, styles.wTotal, styles.thColLast]}>Total ({BDT_SYMBOL})</Text>
              </View>
              {getAreaGroups(entry).map((area) => {
                const areaLineSerials: number[] = area.lines.map(() => ++globalSerial)
                return (
                  <View key={area.id}>
                    <View style={styles.areaTitleRow} wrap={false}>
                      <Text style={styles.areaTitleText}>{softWrapPdfText(area.name)}</Text>
                    </View>
                    {area.lines.map((line, lineIndex) => {
                      const serialNo = areaLineSerials[lineIndex]
                      const isPkg = isPackageLine(line)
                      const nameLines = splitPdfTableLines(line.description, 14)
                      const materialLines = splitPdfTableLines(line.materials, 72)
                      const tableLineCount = Math.max(nameLines.length, materialLines.length)
                      const rowCellStyle = {
                        paddingTop: DETAIL_ROW_VERTICAL_PADDING,
                        paddingBottom: DETAIL_ROW_VERTICAL_PADDING,
                      }

                      return Array.from({ length: tableLineCount }, (_, rowIndex) => {
                        const isFirstMaterialRow = rowIndex === 0
                        const isLastSubRow = rowIndex === tableLineCount - 1
                        const nameText = nameLines[rowIndex] ?? ''
                        const matText = materialLines[rowIndex] ?? ''
                        const isMergedPkg = isPkg && (!line.amount || line.amount <= 0)
                        let quantityCell
                        let priceText = ''

                        if (isFirstMaterialRow && isPkg) {
                          quantityCell = (
                            <View style={[styles.tdCol, styles.wQty, rowCellStyle]}>
                              <Text style={styles.packageBadge}>Package</Text>
                            </View>
                          )
                          priceText = line.unitPriceLabel?.trim() || 'as per project design'
                        } else {
                          quantityCell = (
                            <Text style={[styles.tdCol, styles.wQty, { textAlign: 'center' }, rowCellStyle]}>
                              {isFirstMaterialRow ? formatDetailQtyCell(line) : ''}
                            </Text>
                          )
                          priceText = isFirstMaterialRow ? formatDetailUnitPriceCurrency(line) : ''
                        }

                        const priceCell = <Text style={[styles.tdCol, styles.wPrice, rowCellStyle]}>{priceText}</Text>

                        return (
                          <View
                            key={`${line.id}-${rowIndex}`}
                            wrap={false}
                            style={[
                              styles.tRow,
                              lineIndex % 2 === 1 ? styles.tRowAlt : {},
                              !isLastSubRow ? { borderBottomWidth: 0 } : {},
                            ]}
                          >
                            <Text style={[styles.tdCol, styles.wSl, styles.bold, rowCellStyle]}>
                              {isFirstMaterialRow ? String(serialNo).padStart(2, '0') : ''}
                            </Text>
                            <Text wrap={false} style={[styles.tdCol, styles.wName, rowCellStyle]}>
                              {nameText ? softWrapPdfText(nameText) : ''}
                            </Text>
                            <View style={[styles.tdCol, styles.wMats, styles.matCell, rowCellStyle]}>
                              {matText || isFirstMaterialRow ? (
                                <SingleMaterialLine text={matText} />
                              ) : (
                                <Text wrap={false} style={styles.matText} />
                              )}
                            </View>
                            {quantityCell}
                            {isFirstMaterialRow && isMergedPkg ? (
                              <Text
                                style={[
                                  styles.tdCol,
                                  styles.tdColLast,
                                  { width: '24%', textAlign: 'center', fontSize: 8, color: TEXT_MUTED },
                                  rowCellStyle,
                                ]}
                              >
                                {softWrapPdfText(line.unitPriceLabel?.trim() || 'as per project design')}
                              </Text>
                            ) : (
                              <>
                                {priceCell}
                                <Text
                                  style={[
                                    styles.tdCol,
                                    styles.wTotal,
                                    styles.tdColLast,
                                    styles.bold,
                                    { color: PRIMARY },
                                    rowCellStyle,
                                  ]}
                                >
                                  {isFirstMaterialRow ? formatDetailTotalCurrency(line) : ''}
                                  {isFirstMaterialRow && line.description?.toLowerCase().includes('electric wiring')
                                    ? '\n(Approx)'
                                    : ''}
                                </Text>
                              </>
                            )}
                            {!isFirstMaterialRow && isMergedPkg ? (
                              <Text style={[styles.tdCol, styles.tdColLast, { width: '24%' }, rowCellStyle]} />
                            ) : null}
                          </View>
                        )
                      })
                    })}
                    <View style={[styles.tRow, styles.areaTotalRow]} wrap={false}>
                      <Text style={[styles.tdCol, styles.wSl]} />
                      <Text style={[styles.tdCol, styles.wName]} />
                      <Text style={[styles.tdCol, styles.wMats, styles.bold, styles.areaTotalLabel]}>
                        Total for {softWrapPdfText(area.name)}
                      </Text>
                      <Text style={[styles.tdCol, styles.wQty, styles.bold, { textAlign: 'center' }]}>
                        {formatDetailAmount(getDetailAreaSqft(area.lines))}
                      </Text>
                      <Text style={[styles.tdCol, styles.wPrice]} />
                      <Text style={[styles.tdCol, styles.wTotal, styles.tdColLast, styles.bold, { color: PRIMARY }]}>
                        {formatDetailCurrency(getDetailAreaTotal(area.lines))}
                      </Text>
                    </View>
                  </View>
                )
              })}
            </View>

            <View style={[styles.grandTotalBox, { marginTop: 10 }]} wrap={false}>
              <Text style={styles.grandTotalLabel}>
                TOTAL FOR {softWrapPdfText(entry.floor.name).toUpperCase()} ({formatDetailAmount(getDetailFloorSqft(entry))} SQFT)
              </Text>
              <Text style={styles.grandTotalValue}>{formatDetailCurrency(entry.total)}</Text>
            </View>
            <View style={styles.inWordsBox} wrap={false}>
              <Text style={styles.inWords}>In Words: {amountInWordsTaka(entry.total)}</Text>
            </View>

            <FooterFixed content={content} />
          </Page>
        ))
      })()}

      {/* TERMS PAGE */}
      <Page size="A4" style={styles.page}>
        <WatermarkBackground />
        <GlobalHeader date={content.quotationDate ?? ''} />

        <View style={styles.sectionBanner}>
          <Text style={styles.sectionTitle}>Terms &amp; Signatures</Text>
        </View>

        <View style={{ marginTop: 8 }}>
          {content.notes ? (
            <View style={styles.termBlock}>
              <Text style={styles.termTitle}>Notes</Text>
              <Text style={styles.termContent}>{content.notes}</Text>
            </View>
          ) : null}

          {content.terms ? (
            <View style={styles.termBlock}>
              <Text style={styles.termTitle}>Terms &amp; Conditions</Text>
              <Text style={styles.termContent}>{content.terms}</Text>
            </View>
          ) : null}

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
            {content.paymentTerms ? (
              <View style={styles.termCard}>
                <Text style={styles.termTitle}>Mode of Payment</Text>
                <Text style={styles.termContent}>{content.paymentTerms}</Text>
              </View>
            ) : (
              <View style={{ width: '48.5%' }} />
            )}
            {content.durationNotes ? (
              <View style={styles.termCard}>
                <Text style={styles.termTitle}>Duration of Work</Text>
                <Text style={styles.termContent}>{content.durationNotes}</Text>
              </View>
            ) : (
              <View style={{ width: '48.5%' }} />
            )}
          </View>

          {content.drawingDesign ? (
            <View style={styles.drawingAlert}>
              <Text style={[styles.termContent, { color: '#b71c1c', fontWeight: 'bold' }]}>
                {content.drawingDesign}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 56 }}>
          <View style={styles.sigBox}>
            <View style={styles.sigLine} />
            <Text style={[styles.metaText, styles.bold, { color: PRIMARY, marginTop: 4 }]}>Customer Approval</Text>
            <Text style={styles.metaText}>Sign &amp; Date</Text>
          </View>

          <View style={styles.sigBox}>
            <View style={styles.sigLine} />
            <Text style={[styles.metaText, styles.bold, { color: PRIMARY, marginTop: 4 }]}>
              {content.signatoryName && !/j[ao]hirul\s+islam/i.test(content.signatoryName)
                ? content.signatoryName
                : 'Shopi Ullah Rashed'}
            </Text>
            <Text style={styles.metaText}>{content.signatoryTitle || 'Chief Executive Officer'}</Text>
          </View>
        </View>

        <FooterFixed content={content} />
      </Page>
    </Document>
  )
}
