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

Font.registerHyphenationCallback((word) => [word])

import { amountInWordsTaka } from '@/lib/number-to-words'
import { buildShortQuotationSummary, formatShortQuotationDate } from '@/lib/short-quotation-calculations'
import type { ShortQuotationContent } from '@/lib/short-quotation-types'

const PRIMARY = '#182b31'
const GOLD = '#a57c00'
const GOLD_SOFT = '#fbf6e8'
const SURFACE = '#f4f7f8'
const SURFACE_ALT = '#fafbfc'
const ROOM_BG = '#e8eff0'
const BORDER = '#d8e1e4'
const TEXT_DARK = '#11181c'
const TEXT_MUTED = '#526066'

const HEADER_RESERVED_SPACE = 100
const FOOTER_RESERVED_SPACE = 112

const styles = StyleSheet.create({
  page: {
    paddingTop: HEADER_RESERVED_SPACE,
    paddingBottom: FOOTER_RESERVED_SPACE,
    paddingLeft: 28,
    paddingRight: 28,
    fontSize: 9,
    fontFamily: 'Noto Sans Bengali',
    color: TEXT_DARK,
    backgroundColor: '#ffffff',
    lineHeight: 1.4,
  },
  bold: { fontWeight: 'bold', color: TEXT_DARK },

  // Header
  header: {
    position: 'absolute',
    top: 16,
    left: 28,
    right: 28,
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
    paddingVertical: 9,
    paddingHorizontal: 12,
    marginBottom: 12,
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
    marginBottom: 8,
    paddingBottom: 6,
    borderBottomWidth: 0.5,
    borderBottomColor: BORDER,
  },
  subjectText: {
    fontSize: 9.5,
    color: TEXT_DARK,
  },
  introBox: {
    marginBottom: 12,
  },
  introSalutation: {
    fontSize: 9.5,
    fontWeight: 'bold',
    color: PRIMARY,
    marginBottom: 4,
  },
  introBody: {
    fontSize: 9.5,
    color: TEXT_MUTED,
    textAlign: 'justify',
    lineHeight: 1.5,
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
    marginTop: 8,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: 'bold',
    color: PRIMARY,
    textTransform: 'uppercase',
    letterSpacing: 1.4,
  },

  // Tables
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
    letterSpacing: 0.6,
    paddingVertical: 6,
    paddingHorizontal: 6,
  },
  tRow: {
    flexDirection: 'row',
    alignItems: 'center',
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
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRightWidth: 0.5,
    borderRightColor: BORDER,
    color: TEXT_DARK,
  },
  tdColLast: {
    borderRightWidth: 0,
  },
  roomTitleRow: {
    backgroundColor: ROOM_BG,
    borderLeftWidth: 3,
    borderLeftColor: GOLD,
    borderRightWidth: 0.75,
    borderRightColor: BORDER,
    borderBottomWidth: 0.5,
    borderBottomColor: BORDER,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  roomTitleText: {
    fontSize: 9.5,
    fontWeight: 'bold',
    color: PRIMARY,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
  },
  roomTotalRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    backgroundColor: GOLD_SOFT,
    borderLeftWidth: 0.75,
    borderRightWidth: 0.75,
    borderBottomWidth: 0.75,
    borderColor: BORDER,
    paddingVertical: 5,
    paddingHorizontal: 8,
  },
  roomTotalLabel: {
    fontSize: 8.5,
    fontWeight: 'bold',
    color: PRIMARY,
    letterSpacing: 0.4,
    paddingRight: 12,
  },
  roomTotalValue: {
    fontSize: 9.5,
    fontWeight: 'bold',
    color: PRIMARY,
    minWidth: 80,
    textAlign: 'right',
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
    paddingVertical: 2,
    paddingHorizontal: 6,
    textTransform: 'uppercase',
  },

  // Column Widths
  wSumSl: { width: '8%', textAlign: 'center' },
  wSumName: { width: '70%', paddingLeft: 10 },
  wSumTotal: { width: '22%', textAlign: 'right' },
  summaryFloorRow: { backgroundColor: SURFACE },

  wSl: { width: '6%', textAlign: 'center' },
  wName: { width: '50%' },
  wQty: { width: '12%', textAlign: 'center' },
  wPrice: { width: '15%', textAlign: 'center' },
  wTotal: { width: '17%', textAlign: 'right' },

  // Grand Total & In Words
  grandTotalBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: PRIMARY,
    paddingVertical: 8,
    paddingHorizontal: 8,
    marginTop: 8,
    borderRadius: 2,
  },
  grandTotalLabel: {
    width: '78%',
    textAlign: 'right',
    paddingRight: 12,
    fontWeight: 'bold',
    fontSize: 9.5,
    color: '#ffffff',
    letterSpacing: 0.8,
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
    fontWeight: 'bold',
  },

  // Notes
  notesContainer: {
    marginTop: 14,
    backgroundColor: SURFACE,
    borderWidth: 0.5,
    borderColor: BORDER,
    borderRadius: 3,
    padding: 10,
  },
  noteRow: {
    flexDirection: 'row',
    marginTop: 4,
  },
  noteIndex: {
    fontSize: 9,
    fontWeight: 'bold',
    color: GOLD,
    width: 18,
  },
  noteText: {
    fontSize: 9,
    color: TEXT_DARK,
    flex: 1,
    lineHeight: 1.4,
  },

  // Footer
  footerFixed: {
    position: 'absolute',
    bottom: 14,
    left: 28,
    right: 28,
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
})

function formatAmount(value: number) {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(value)
}
function formatCurrency(value: number) {
  return formatAmount(value)
}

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

function formatDownloadDateTime(value: string | undefined) {
  if (!value) return 'Not downloaded yet'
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

const GlobalHeader = ({ content, showDate = true }: { content: ShortQuotationContent; showDate?: boolean }) => (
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
        {showDate ? (
          <>
            <Text style={styles.metaLabel}>Quotation Date</Text>
            <Text style={styles.metaValue}>{formatShortQuotationDate(content.quotationDate)}</Text>
          </>
        ) : null}
      </View>
    </View>
  </View>
)

const FooterFixed = ({ content }: { content: ShortQuotationContent }) => (
  <View style={styles.footerFixed} fixed>
    <View style={styles.footerDivider} />
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <View style={{ width: '54%' }}>
        <Text style={[styles.footerText, { color: PRIMARY, fontWeight: 'bold', fontSize: 8, marginBottom: 2 }]}>
          Interior Concepts Studio
        </Text>
        <Text style={styles.footerText}>
          174/1, South Badda Lake View Road, Gulshan-1, Dhaka-1212, Bangladesh
        </Text>
      </View>
      <View style={{ width: '44%', alignItems: 'flex-end', justifyContent: 'flex-end' }}>
        <Text style={styles.footerText}>+880 1334-935530, +880 1334-935531</Text>
        <Text style={[styles.footerText, { color: PRIMARY, fontWeight: 'bold' }]}>interiorconceptsstudio.com</Text>
        <Text style={styles.footerText}>© 2026 All rights reserved.</Text>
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

export function PlaygroundShortQuotationDocument({ content }: { content: ShortQuotationContent }) {
  const summary = buildShortQuotationSummary(content)
  const cleanIntro = (content.introLetter || '').replace('Dear Sir,\n', '').replace('Dear Sir,', '').trim()
  const lineSerials = new Map<string, number>()
  summary.floors.forEach((floor) => {
    floor.rooms.forEach((room) => {
      room.lines.forEach((line) => lineSerials.set(line.id, lineSerials.size + 1))
    })
  })

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <WatermarkBackground />
        <GlobalHeader content={content} />

        <View style={styles.clientCard}>
          <Text style={styles.clientLabel}>Prepared For</Text>
          <Text style={styles.clientName}>{content.clientName}</Text>
          {content.clientAddress ? (
            <Text style={styles.clientAddress}>
              <Text style={styles.bold}>Address: </Text>
              {content.clientAddress}
            </Text>
          ) : null}
        </View>

        {content.subject ? (
          <View style={styles.subjectBox}>
            <Text style={styles.subjectText}>
              <Text style={[styles.bold, { color: PRIMARY }]}>Subject: </Text>
              {content.subject}
            </Text>
          </View>
        ) : null}

        {cleanIntro ? (
          <View style={styles.introBox}>
            <Text style={styles.introSalutation}>Dear Sir,</Text>
            <Text style={styles.introBody}>{cleanIntro}</Text>
          </View>
        ) : null}

        <View style={styles.sectionBanner}>
          <Text style={styles.sectionTitle}>{content.packageTier} Tentative Quotation Summary</Text>
        </View>

        <View style={styles.tHead}>
          <Text style={[styles.thCol, styles.wSumSl]}>SL</Text>
          <Text style={[styles.thCol, styles.wSumName]}>Description</Text>
          <Text style={[styles.thCol, styles.wSumTotal]}>Amount</Text>
        </View>

        {summary.floors.map((entry, index) => (
          <View key={entry.floor.id}>
            <View style={[styles.tRow, styles.summaryFloorRow]}>
              <Text style={[styles.tdCol, styles.wSumSl, styles.tdColLast, styles.bold]}>
                {String(index + 1).padStart(2, '0')}
              </Text>
              <Text style={[styles.tdCol, styles.wSumName, styles.tdColLast]}>
                {softWrapPdfText(entry.floor.name)}
              </Text>
              <Text style={[styles.tdCol, styles.wSumTotal, styles.tdColLast, styles.bold, { color: PRIMARY }]}>
                {formatCurrency(entry.total)}
              </Text>
            </View>
          </View>
        ))}

        <View style={styles.grandTotalBox}>
          <Text style={styles.grandTotalLabel}>GRAND TOTAL</Text>
          <Text style={styles.grandTotalValue}>{formatCurrency(summary.grandTotal)}</Text>
        </View>
        <View style={styles.inWordsBox}>
          <Text style={styles.inWords}>In Words: {amountInWordsTaka(summary.grandTotal)}</Text>
        </View>

        <FooterFixed content={content} />
      </Page>

      {summary.floors.map((floor, floorIndex) => (
        <Page key={floor.floor.id} size="A4" style={styles.page}>
          <WatermarkBackground />
          <GlobalHeader content={content} showDate={false} />

          <View style={styles.sectionBanner}>
            <Text style={styles.sectionTitle}>{softWrapPdfText(floor.floor.name)}</Text>
          </View>

          <View style={styles.tHead} fixed>
            <Text style={[styles.thCol, styles.wSl]}>SL</Text>
            <Text style={[styles.thCol, styles.wName]}>Name</Text>
            <Text style={[styles.thCol, styles.wQty]}>Qty/Sft</Text>
            <Text style={[styles.thCol, styles.wPrice]}>Unit Price</Text>
            <Text style={[styles.thCol, styles.wTotal]}>Total</Text>
          </View>

          {floor.rooms.map((room) => (
            <View key={room.room.id}>
              <View style={styles.roomTitleRow} wrap={false}>
                <Text style={styles.roomTitleText}>{softWrapPdfText(room.room.name)}</Text>
              </View>
              {room.lines.map((line, index) => {
                const isMergedLumpSum = line.isLumpSum && (!line.total || line.total <= 0)
                return (
                  <View key={line.id} wrap={false} style={[styles.tRow, index % 2 === 1 ? styles.tRowAlt : {}]}>
                    <Text style={[styles.tdCol, styles.wSl, styles.bold]}>
                      {String(lineSerials.get(line.id) ?? index + 1).padStart(2, '0')}
                    </Text>
                    <Text style={[styles.tdCol, styles.wName]}>{softWrapPdfText(line.name)}</Text>
                    <View style={[styles.tdCol, styles.wQty]}>
                      {line.isLumpSum ? (
                        <Text style={styles.packageBadge}>Package</Text>
                      ) : (
                        <Text>{formatAmount(line.quantitySqft ?? 0)}</Text>
                      )}
                    </View>
                    {isMergedLumpSum ? (
                      <Text style={[styles.tdCol, styles.tdColLast, { width: '32%', textAlign: 'center', fontSize: 8, color: TEXT_MUTED }]}>
                        {softWrapPdfText(line.unitPriceLabel?.trim() || 'as per project design')}
                      </Text>
                    ) : (
                      <>
                        <Text
                          style={[
                            styles.tdCol,
                            styles.wPrice,
                            line.isLumpSum ? { fontSize: 8, textAlign: 'center', color: TEXT_MUTED } : {},
                          ]}
                        >
                          {line.isLumpSum
                            ? softWrapPdfText(line.unitPriceLabel?.trim() || 'as per project design')
                            : formatAmount(line.unitPrice ?? 0)}
                        </Text>
                        <Text style={[styles.tdCol, styles.wTotal, styles.tdColLast, styles.bold, { color: PRIMARY }]}>
                          {formatAmount(line.total)}
                        </Text>
                      </>
                    )}
                  </View>
                )
              })}
              <View style={styles.roomTotalRow} wrap={false}>
                <Text style={styles.roomTotalLabel}>
                  TOTAL FOR {softWrapPdfText(room.room.name).toUpperCase()}
                </Text>
                <Text style={styles.roomTotalValue}>{formatAmount(room.total)}</Text>
              </View>
            </View>
          ))}

          <View style={styles.grandTotalBox} wrap={false}>
            <Text style={styles.grandTotalLabel}>
              TOTAL FOR {softWrapPdfText(floor.floor.name).toUpperCase()}
            </Text>
            <Text style={styles.grandTotalValue}>{formatCurrency(floor.total)}</Text>
          </View>
          <View style={styles.inWordsBox} wrap={false}>
            <Text style={styles.inWords}>In Words: {amountInWordsTaka(floor.total)}</Text>
          </View>

          {floorIndex === summary.floors.length - 1 && content.footerNotes.length > 0 ? (
            <View style={{ marginTop: 14 }} wrap={false}>
              <View style={styles.sectionBanner}>
                <Text style={styles.sectionTitle}>Notes</Text>
              </View>
              <View style={styles.notesContainer}>
                {content.footerNotes.map((note, index) => (
                  <View key={index} style={styles.noteRow}>
                    <Text style={styles.noteIndex}>{index + 1}.</Text>
                    <Text style={styles.noteText}>{softWrapPdfText(note)}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          <FooterFixed content={content} />
        </Page>
      ))}
    </Document>
  )
}
