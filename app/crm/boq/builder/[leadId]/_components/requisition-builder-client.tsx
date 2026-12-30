'use client'

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  Save,
  Send,
  Plus,
  Trash2,
  Boxes,
  HelpCircle,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Search,
  Target,
  Package,
  Layers,
  Building,
  Folder,
  CheckCircle2,
  Sparkles,
  AlertCircle,
  Download,
  Wrench,
  Pin,
  FlaskConical,
  Receipt,
  Lightbulb,
  Zap,
  Check,
  X,
  Truck,
} from 'lucide-react'
import { saveMaterialRequisition, createBoqAmendment, type RequisitionItemInput } from '@/lib/boq-service'
import { DEFAULT_CABINET_CATALOG, getCabinetThicknessOptions } from '@/lib/boq-cabinet-catalog'
import {
  inferProductCategoryRule,
  UI_SECTION_CATEGORIES,
  type UiSectionCategory,
} from '@/lib/boq-product-category-map'
import { RequisitionPdfExportModal } from './requisition-pdf-modal'
import type {
  QuotationDraftContent,
  QuotationSection,
  QuotationArea,
  QuotationLineItem,
} from '@/lib/quotation-types'

import type {
  RequisitionWorkCategory,
  WallPanelingSubType,
  CabinetSubType,
  AccessoriesSubType,
  ApplianceSubType,
  CeilingSubType,
  ViewModeType,
  CardSection,
  SectionsMap,
  ItemsMap,
  RequisitionFieldValue,
  SavedRequisitionItem,
  BoardVariantAttributes,
  BoqSavedAccessoryItem,
  BoqSavedApplianceItem,
  Props,
} from './types/boq-builder-types'
import {
  WORK_CATEGORIES,
  UOM_OPTIONS,
  EXTRA_KEY,
  DEFAULT_ACCESSORY_CATEGORIES,
  DEFAULT_SAVED_ACCESSORIES,
  DEFAULT_APPLIANCE_CATEGORIES,
  DEFAULT_SAVED_APPLIANCES,
  BOARD_BASE_MATERIAL_GROUPS,
  BOARD_BASE_MATERIALS,
  BOARD_LAMINATE_CATALOG,
  WALL_PANELING_SUBTYPES,
  WALL_PANEL_ONLY_SUBTYPES,
  HARDWARE_ONLY_SUBTYPES,
  HARDWARE_COLORS,
  CABINET_SUBTYPES,
  ACCESSORIES_SUBTYPES,
  APPLIANCE_SUBTYPES,
  CEILING_SUBTYPES,
  CATEGORY_COLORS,
} from './constants/boq-builder-constants'
import {
  scheduleItem,
  CEILING_LIGHTING_CATALOG,
  CEILING_LIGHTING_SCHEDULE,
  CEILING_ELECTRICAL_CATALOG,
  CEILING_ELECTRICAL_SCHEDULE,
  ELECTRICAL_WORK_SCHEDULE,
} from './constants/boq-lighting-electrical-catalogs'
import {
  SAMPLE_WALL_PANEL_ITEMS,
  SAMPLE_LOUVER_PROFILE_ITEMS,
  SAMPLE_SCREW_FASTENER_ITEMS,
  SAMPLE_NAIL_PIN_ITEMS,
  SAMPLE_ADHESIVE_CHEMICAL_ITEMS,
  SAMPLE_CABINET_CORE_BOARD_ITEMS,
  SAMPLE_CABINET_HPL_PASTING_ITEMS,
  SAMPLE_ACCESSORY_HARDWARE_ITEMS,
  SAMPLE_ACCESSORY_SERVICES_ITEMS,
  SAMPLE_CORE_APPLIANCE_ITEMS,
} from './constants/boq-seed-catalogs'

export type {
  RequisitionWorkCategory,
  WallPanelingSubType,
  CabinetSubType,
  AccessoriesSubType,
  ApplianceSubType,
  CeilingSubType,
  ViewModeType,
  CardSection,
  SectionsMap,
  ItemsMap,
  RequisitionFieldValue,
  SavedRequisitionItem,
  BoardVariantAttributes,
  BoqSavedAccessoryItem,
  BoqSavedApplianceItem,
  Props,
}
export {
  DEFAULT_ACCESSORY_CATEGORIES,
  DEFAULT_SAVED_ACCESSORIES,
  DEFAULT_APPLIANCE_CATEGORIES,
  DEFAULT_SAVED_APPLIANCES,
  CEILING_LIGHTING_CATALOG,
  CEILING_LIGHTING_SCHEDULE,
  CEILING_ELECTRICAL_CATALOG,
  CEILING_ELECTRICAL_SCHEDULE,
  ELECTRICAL_WORK_SCHEDULE,
}

import {
  sectionItemKey,
  blankItem,
  flattenItems,
  parseDimensions,
  formatDimensions,
  seedFromExisting,
  computeInitialState,
} from './helpers/boq-state-seeders'
import {
  type SaveStatus,
  type PdfTableDoc,
  type PdfRgb,
  type PdfColumnStyles,
  type RequisitionPdfTableConfig,
  getViewModeForSection,
  getWorkCategoryLabel,
  formatBdtRounded,
  safePdfText,
  safeFilePart,
  cleanPdfLabel,
  getSectionTypeLabel,
  pdfAttr,
  pdfQty,
  buildSectionPdfTable,
} from './helpers/boq-pdf-builder'
import {
  DECORATIVE_PANEL_GROUPS,
  isReadymadePanel,
  isCustomizePanel,
} from './helpers/boq-panel-classification'
import {
  GRID_CELL_INPUT,
  GRID_CELL_BOLD,
  GRID_CELL_MONO,
  GRID_CELL_NUM,
  GRID_CELL_SELECT,
  GRID_TH,
  GRID_TD,
} from './constants/boq-grid-styles'
import { UsedMaterialsPalette } from './palette/used-materials-palette'
import { EdgingTapeInput } from './inputs/edging-tape-input'
import { BoardDatalists } from './inputs/board-datalists'
import { CabinetCombobox } from './inputs/cabinet-combobox'
import { AccessoryItemCombobox } from './inputs/accessory-item-combobox'
import { ApplianceItemCombobox } from './inputs/appliance-item-combobox'
import { LaminateFinishPicker } from './inputs/laminate-finish-picker'
import { AddSectionForm, AddSectionModal, ScheduleSelection } from './sections/add-section-modal'




























/* ─────────────────────────────────────────────
   Sub-component: Material row table
───────────────────────────────────────────── */
import { MaterialRowsTable } from './sections/material-rows-table'
import { SectionBlock } from './sections/section-block'

export function RequisitionBuilderClient({
  lead,
  existingRequisition,
}: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [isSavedDialogVisible, setIsSavedDialogVisible] = useState(false)
  const [savedDialogMessage, setSavedDialogMessage] = useState('Saved successfully')
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null)
  const [lastSavedStatus, setLastSavedStatus] = useState<SaveStatus | null>(
    existingRequisition?.status === 'SUBMITTED' ? 'SUBMITTED' : existingRequisition ? 'DRAFT' : null
  )
  const [isPdfGenerating, setIsPdfGenerating] = useState(false)
  const [isAmendmentModalOpen, setIsAmendmentModalOpen] = useState(false)
  const [amendmentText, setAmendmentText] = useState('')
  const [isSubmittingAmendment, setIsSubmittingAmendment] = useState(false)
  const [notes, setNotes] = useState<string>(existingRequisition?.notes || '')
  const [boqSavedAccessories, setBoqSavedAccessories] = useState<BoqSavedAccessoryItem[]>(DEFAULT_SAVED_ACCESSORIES)

  useEffect(() => {
    fetch('/api/boq/saved-accessories')
      .then((r) => r.json())
      .then((data: { success: boolean; items?: BoqSavedAccessoryItem[] }) => {
        if (data.success && data.items) setBoqSavedAccessories(data.items)
      })
      .catch(() => {})
  }, [])

  // ── Per-section architecture state ──
  const [sectionsMap, setSectionsMap] = useState<SectionsMap>(() => computeInitialState(existingRequisition).sectionsMap)
  const [itemsMap, setItemsMap] = useState<ItemsMap>(() => computeInitialState(existingRequisition).itemsMap)

  const [isAddSectionModalOpen, setIsAddSectionModalOpen] = useState(false)
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false)
  const [isUsedPaletteOpen, setIsUsedPaletteOpen] = useState(false)

  // Unified lead-level workspace (no floor/room/quotation grouping)
  const currentCardKey = EXTRA_KEY
  const currentSlideSections = sectionsMap[currentCardKey] ?? []
  const productSlides = useMemo(
    () => [
      {
        id: EXTRA_KEY,
        type: 'EXTRA' as const,
        index: 1,
        title: `${lead.name} — Requisition`,
        sectionName: 'All Materials',
        amount: 0,
      },
    ],
    [lead.name]
  )
  const currentSlide = productSlides[0]
  const safeSlideIndex = 0
  const lineItems = useMemo<QuotationLineItem[]>(() => [], [])
  const areas = useMemo<QuotationArea[]>(() => [], [])

  // ── Active section detection for bottom smart action bar (IntersectionObserver) ──
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null)
  const visibleSectionRatios = useRef(new Map<string, number>())

  useEffect(() => {
    visibleSectionRatios.current.clear()

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const sectionId = entry.target.getAttribute('data-boq-section-id')
          if (!sectionId) return
          if (entry.isIntersecting) {
            visibleSectionRatios.current.set(sectionId, entry.intersectionRatio)
          } else {
            visibleSectionRatios.current.delete(sectionId)
          }
        })

        const mostVisible = [...visibleSectionRatios.current.entries()].sort((a, b) => b[1] - a[1])[0]
        if (mostVisible) {
          setActiveSectionId(mostVisible[0])
        }
      },
      {
        rootMargin: '-10% 0px -40% 0px',
        threshold: [0, 0.25, 0.5, 0.75, 1],
      }
    )

    const sectionElements = document.querySelectorAll('[data-boq-section-id]')
    sectionElements.forEach((el) => observer.observe(el))

    return () => {
      observer.disconnect()
    }
  }, [sectionsMap])

  const effectiveActiveSectionId = useMemo(() => {
    if (activeSectionId && currentSlideSections.some((s) => s.id === activeSectionId)) {
      return activeSectionId
    }
    return currentSlideSections[0]?.id ?? null
  }, [activeSectionId, currentSlideSections])

  const activeSectionObj = useMemo(
    () => currentSlideSections.find((s) => s.id === effectiveActiveSectionId) ?? currentSlideSections[0] ?? null,
    [currentSlideSections, effectiveActiveSectionId]
  )

  const activeSectionName = useMemo(() => {
    if (!activeSectionObj) return null
    return getSectionTypeLabel(activeSectionObj)
  }, [activeSectionObj])

  // ── Keyboard shortcuts: ArrowLeft / Right for slides, Esc for drawer ──
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // Don't intercept if user is typing in an input, textarea, select, or editable element
      const target = event.target as HTMLElement | null
      const tag = target?.tagName?.toLowerCase()
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        target?.isContentEditable ||
        target?.closest('input, textarea, select, [contenteditable="true"]')
      ) {
        return
      }

      // If a modal or palette is open, don't navigate slides on arrow keys
      if (isAddSectionModalOpen || isPdfModalOpen || isAmendmentModalOpen || isSavedDialogVisible) {
        return
      }

      if (event.key === 'Escape') {
        if (isUsedPaletteOpen) {
          event.preventDefault()
          setIsUsedPaletteOpen(false)
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isUsedPaletteOpen, isAddSectionModalOpen, isPdfModalOpen, isAmendmentModalOpen, isSavedDialogVisible])

  // ── Section helpers ──
  const getSectionsForCard = (cardKey: string): CardSection[] => sectionsMap[cardKey] ?? []

  const getRowsForSection = (cardKey: string, sectionId: string): RequisitionItemInput[] =>
    itemsMap[sectionItemKey(cardKey, sectionId)] ?? []

  const addSection = (
    cardKey: string,
    category: RequisitionWorkCategory,
    wallPanelingSubType?: WallPanelingSubType,
    cabinetSubType?: CabinetSubType,
    accessoriesSubType?: AccessoriesSubType,
    applianceSubType?: ApplianceSubType,
    ceilingSubType?: CeilingSubType,
    quotationLineItemId?: string,
    includeSourceSchedule = false,
  ) => {
    const isElectrical = category === 'ELECTRICAL_WORK' || (category === 'CEILING' && ceilingSubType === 'ELECTRICAL_DEVICES')
    const isLighting = category === 'CEILING' && ceilingSubType !== 'ELECTRICAL_DEVICES'
    const scheduleKey = isLighting ? 'ceiling-light-xl-v2' : isElectrical ? 'ceiling-electrical-xl-v1' : null
    if (includeSourceSchedule && scheduleKey) {
      const alreadyLoaded = (sectionsMap[cardKey] ?? []).some((section) =>
        (itemsMap[sectionItemKey(cardKey, section.id)] ?? []).some((item) => item.variantAttributes?.sourceScheduleKey === scheduleKey),
      )
      if (alreadyLoaded) {
        setSaveError(`The ${isLighting ? 'ceiling lighting' : 'electrical devices'} schedule is already loaded for this quotation item. Add rows to the existing section instead of importing it again.`)
        return
      }
    }
    const sectionId = `section-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    const initialRows = includeSourceSchedule && isLighting
      ? CEILING_LIGHTING_SCHEDULE.map((item) => ({ ...item, quotationLineItemId, variantAttributes: { ...(item.variantAttributes || {}), ceilingSubType: 'CEILING_LIGHTING' } }))
      : includeSourceSchedule && isElectrical
      ? ELECTRICAL_WORK_SCHEDULE.map((item) => ({ ...item, quotationLineItemId, variantAttributes: { ...(item.variantAttributes || {}), ceilingSubType: 'ELECTRICAL_DEVICES' } }))
      : category === 'APPLIANCES' && applianceSubType === 'CORE_APPLIANCES'
      ? SAMPLE_CORE_APPLIANCE_ITEMS.map((item) => ({
          ...item,
          quotationLineItemId,
          variantAttributes: { ...(item.variantAttributes || {}), applianceSubType },
        }))
      : (() => {
          const item = blankItem(category, wallPanelingSubType, cabinetSubType, accessoriesSubType, applianceSubType, ceilingSubType, quotationLineItemId)
          // Auto-set srNo '1' for first cabinet row
          if (category === 'CABINETS_CLOSETS') {
            item.variantAttributes = { ...item.variantAttributes, srNo: '1', lineNo: '1' }
          }
          return [item]
        })()

    setSectionsMap((prev) => ({
      ...prev,
      [cardKey]: [...(prev[cardKey] ?? []), { id: sectionId, category, wallPanelingSubType, cabinetSubType, accessoriesSubType, applianceSubType, ceilingSubType, collapsed: false }],
    }))
    setItemsMap((prev) => ({
      ...prev,
      [sectionItemKey(cardKey, sectionId)]: initialRows,
    }))
  }


  const removeSection = (cardKey: string, sectionId: string) => {
    setSectionsMap((prev) => ({
      ...prev,
      [cardKey]: (prev[cardKey] ?? []).filter((s) => s.id !== sectionId),
    }))
    setItemsMap((prev) => {
      const next = { ...prev }
      delete next[sectionItemKey(cardKey, sectionId)]
      return next
    })
  }

  const toggleSectionCollapse = (cardKey: string, sectionId: string) => {
    setSectionsMap((prev) => ({
      ...prev,
      [cardKey]: (prev[cardKey] ?? []).map((s) => (s.id === sectionId ? { ...s, collapsed: !s.collapsed } : s)),
    }))
  }

  const updateRow = (cardKey: string, sectionId: string, rowIndex: number, field: keyof RequisitionItemInput, rawValue: RequisitionFieldValue) => {
    const key = sectionItemKey(cardKey, sectionId)
    setItemsMap((prev) => {
      const rows = [...(prev[key] ?? [])]
      const current = { ...rows[rowIndex], [field]: rawValue }
      if (field === 'netQuantity' && current.variantAttributes?.sourceScheduleKey) {
        const confirmed = rawValue !== '' && rawValue !== null && rawValue !== undefined && Number.isFinite(Number(rawValue))
        current.variantAttributes = { ...current.variantAttributes, sourceQuantityStatus: confirmed ? 'CONFIRMED' : 'NEEDS_CONFIRMATION' }
        if (confirmed && current.remarks?.includes('Quantity not specified in source list')) current.remarks = ''
      }
      if (field === 'netQuantity' || field === 'wastagePercent') {
        const net = Number(field === 'netQuantity' ? rawValue : current.netQuantity) || 0
        const waste = Number(field === 'wastagePercent' ? rawValue : current.wastagePercent) || 0
        current.finalQuantity = Math.round(net * (1 + waste / 100) * 100) / 100
      }
      rows[rowIndex] = current
      return { ...prev, [key]: rows }
    })
  }

  const updateVariant = (cardKey: string, sectionId: string, rowIndex: number, field: keyof BoardVariantAttributes, value: string) => {
    const key = sectionItemKey(cardKey, sectionId)
    setItemsMap((prev) => {
      const rows = [...(prev[key] ?? [])]
      const current = { ...rows[rowIndex] }
      const prevAttrs: BoardVariantAttributes = current.variantAttributes || {}
      const nextAttrs = { ...prevAttrs, [field]: value }
      // Auto-rebuild dimensions string when any individual dimension field changes
      if (field === 'dimW' || field === 'dimH' || field === 'dimD') {
        nextAttrs.dimensions = formatDimensions(nextAttrs.dimW, nextAttrs.dimD, nextAttrs.dimH)
      }
      // Auto-select MR MDF for Champagne Gold prelaminated finish in Wall Paneling & Cabinets
      if (
        field === 'laminateTopSurface' ||
        field === 'frontLaminateCode' ||
        field === 'laminateFinishDetails' ||
        field === 'surfaceCodeFinish' ||
        field === 'backLaminateCode'
      ) {
        const lower = (value || '').toLowerCase()
        if (lower.includes('champaign') || lower.includes('champagne')) {
          const mrMdfFull = 'MR MDF Architect Grade Board'
          nextAttrs.baseMaterial = mrMdfFull
          const cardSecs = sectionsMap[cardKey] ?? []
          const sec = cardSecs.find((s) => s.id === sectionId)
          if (sec?.category === 'CABINETS_CLOSETS' || nextAttrs.coreSubstrateType !== undefined) {
            nextAttrs.coreSubstrateType = mrMdfFull
          }
          if (!current.materialName || current.materialName === 'Board' || current.materialName === 'MR Board') {
            current.materialName = mrMdfFull
          }
        }
      }
      current.variantAttributes = nextAttrs
      const specParts = [
        nextAttrs.coreThickness || nextAttrs.profileType || nextAttrs.fastenerType || nextAttrs.nailType || nextAttrs.chemicalClass || nextAttrs.accessoryCategory || nextAttrs.serviceCategory || nextAttrs.brandModelCode,
        nextAttrs.baseMaterial || nextAttrs.coreSubstrateType || nextAttrs.material || nextAttrs.lengthInches || nextAttrs.lengthSpec || nextAttrs.applicationMethod || nextAttrs.itemCode || nextAttrs.quantityUnit || nextAttrs.outerDimensions,
        nextAttrs.laminateTopSurface || nextAttrs.laminateFinishDetails || nextAttrs.frontLaminateCode || nextAttrs.accentFinish || nextAttrs.gaugeSize || nextAttrs.thicknessSpec || nextAttrs.dimensions || nextAttrs.rateType || nextAttrs.cabinetNicheCutOutSize,
        nextAttrs.surfaceCodeFinish || nextAttrs.backLaminateCode || nextAttrs.sideSpecification || nextAttrs.codeVariant || nextAttrs.materialFinish || nextAttrs.unitPrice || nextAttrs.estimatedTotal || nextAttrs.mepUtilityRequirements,
      ].filter(Boolean)
      if (specParts.length > 0) current.specifications = specParts.join(' | ')
      rows[rowIndex] = current
      return { ...prev, [key]: rows }
    })
  }

  const addRow = (cardKey: string, sectionId: string, quotationLineItemId?: string) => {
    const sectionInfo = (sectionsMap[cardKey] ?? []).find((s) => s.id === sectionId)
    const key = sectionItemKey(cardKey, sectionId)
    setItemsMap((prev) => {
      const existingRows = prev[key] ?? []
      const newItem = blankItem(
        sectionInfo?.category ?? 'WALL_PANELING',
        sectionInfo?.wallPanelingSubType,
        sectionInfo?.cabinetSubType,
        sectionInfo?.accessoriesSubType,
        sectionInfo?.applianceSubType,
        sectionInfo?.ceilingSubType,
        quotationLineItemId
      )
      // Auto-increment srNo for cabinet rows
      if (sectionInfo?.category === 'CABINETS_CLOSETS') {
        const nextSrNo = String(existingRows.length + 1)
        newItem.variantAttributes = { ...newItem.variantAttributes, srNo: nextSrNo, lineNo: nextSrNo }
      }
      return { ...prev, [key]: [...existingRows, newItem] }
    })
  }

  const handlePasteItemToSection = useCallback((item: RequisitionItemInput, targetSectionId?: string, targetCardKey?: string) => {
    const cardKey = targetCardKey || currentCardKey
    const cardSections = sectionsMap[cardKey] ?? []
    const secId = targetSectionId || activeSectionObj?.id || cardSections[0]?.id

    if (!secId) {
      setSaveError('Please add a section first before pasting materials.')
      return
    }

    const key = sectionItemKey(cardKey, secId)
    setItemsMap((prev) => {
      const existingRows = prev[key] ?? []
      const clonedItem: RequisitionItemInput = {
        ...item,
        id: `copied-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        quotationLineItemId: cardKey !== EXTRA_KEY ? cardKey : undefined,
        variantAttributes: {
          ...(item.variantAttributes || {}),
        },
      }

      // If cabinet row, ensure appropriate srNo
      const secInfo = cardSections.find((s) => s.id === secId)
      if (secInfo?.category === 'CABINETS_CLOSETS') {
        const nextSrNo = String(existingRows.length + 1)
        clonedItem.variantAttributes = { ...clonedItem.variantAttributes, srNo: nextSrNo, lineNo: nextSrNo }
      }

      // If existing section has only 1 empty row, replace it
      const firstRow = existingRows[0]
      const isFirstEmpty = existingRows.length === 1 && (
        !firstRow?.materialName || firstRow?.materialName.trim() === '' || firstRow?.materialName === 'Board'
      ) && (
        !firstRow?.variantAttributes?.baseMaterial &&
        !firstRow?.variantAttributes?.laminateTopSurface &&
        !firstRow?.variantAttributes?.profileType &&
        !firstRow?.variantAttributes?.fastenerType &&
        !firstRow?.variantAttributes?.itemCode
      )

      if (isFirstEmpty) {
        return { ...prev, [key]: [clonedItem] }
      }

      return { ...prev, [key]: [...existingRows, clonedItem] }
    })

    const secInfo = cardSections.find((s) => s.id === secId)
    if (secInfo?.collapsed) {
      toggleSectionCollapse(cardKey, secId)
    }
    setTimeout(() => {
      document.getElementById(`section-dom-${secId}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      })
    }, 150)

    setSaveSuccess(`Inserted "${item.materialName || 'Material'}" into section!`)
    setTimeout(() => setSaveSuccess(null), 3000)
  }, [activeSectionObj, currentCardKey, sectionsMap])

  const removeRow = (cardKey: string, sectionId: string, rowIndex: number) => {
    const key = sectionItemKey(cardKey, sectionId)
    setItemsMap((prev) => ({ ...prev, [key]: (prev[key] ?? []).filter((_, i) => i !== rowIndex) }))
  }

  const loadPresetForSection = (cardKey: string, sectionId: string, subType: WallPanelingSubType, quotationLineItemId?: string) => {
    const presetMap: Record<WallPanelingSubType, RequisitionItemInput[]> = {
      CORE_BOARDS: SAMPLE_WALL_PANEL_ITEMS,
      LOUVERS_PROFILES: SAMPLE_LOUVER_PROFILE_ITEMS,
      SCREWS_FASTENERS: SAMPLE_SCREW_FASTENER_ITEMS,
      NAILS_PINS: SAMPLE_NAIL_PIN_ITEMS,
      ADHESIVES: SAMPLE_ADHESIVE_CHEMICAL_ITEMS,
    }
    const presetItems = presetMap[subType].map((item) => ({
      ...item,
      quotationLineItemId,
      variantAttributes: { ...(item.variantAttributes || {}), wpSubType: subType },
    }))
    const key = sectionItemKey(cardKey, sectionId)
    setItemsMap((prev) => ({ ...prev, [key]: [...(prev[key] ?? []), ...presetItems] }))
  }

  const loadCabinetPresetForSection = (cardKey: string, sectionId: string, subType: CabinetSubType, quotationLineItemId?: string) => {
    const presetMap: Record<CabinetSubType, RequisitionItemInput[]> = {
      BOARD_SPEC: SAMPLE_CABINET_CORE_BOARD_ITEMS,
      CORE_BOARD_SPEC: SAMPLE_CABINET_CORE_BOARD_ITEMS,
      HPL_PASTING: SAMPLE_CABINET_HPL_PASTING_ITEMS,
    }
    const presetItems = presetMap[subType].map((item) => ({
      ...item,
      quotationLineItemId,
      variantAttributes: { ...(item.variantAttributes || {}), cabinetSubType: subType },
    }))
    const key = sectionItemKey(cardKey, sectionId)
    setItemsMap((prev) => ({ ...prev, [key]: [...(prev[key] ?? []), ...presetItems] }))
  }

  const loadAccessoryPresetForSection = (cardKey: string, sectionId: string, subType: AccessoriesSubType, quotationLineItemId?: string) => {
    const presetMap: Record<AccessoriesSubType, RequisitionItemInput[]> = {
      HARDWARE_ACCESSORIES: SAMPLE_ACCESSORY_HARDWARE_ITEMS,
      SERVICES_DELIVERABLES: SAMPLE_ACCESSORY_SERVICES_ITEMS,
    }
    const presetItems = presetMap[subType].map((item) => {
      const attrs = item.variantAttributes || {}
      const parsed = parseDimensions(attrs.dimensions as string | undefined)
      return {
        ...item,
        quotationLineItemId,
        variantAttributes: {
          ...attrs,
          dimW: attrs.dimW || parsed.dimW,
          dimD: attrs.dimD || parsed.dimD,
          dimH: attrs.dimH || parsed.dimH,
          accessoriesSubType: subType,
        },
      }
    })
    const key = sectionItemKey(cardKey, sectionId)
    setItemsMap((prev) => ({ ...prev, [key]: [...(prev[key] ?? []), ...presetItems] }))
  }

  const handleSelectSavedAccessory = useCallback((cardKey: string, sectionId: string, rowIndex: number, item: BoqSavedAccessoryItem) => {
    const key = sectionItemKey(cardKey, sectionId)
    setItemsMap((prev) => {
      const rows = [...(prev[key] ?? [])]
      const current = { ...rows[rowIndex] }
      current.materialName = item.name
      if (item.defaultUnit) current.unit = item.defaultUnit
      const prevAttrs: BoardVariantAttributes = current.variantAttributes || {}
      const nextAttrs: BoardVariantAttributes = {
        ...prevAttrs,
        accessoryCategory: item.category,
        itemCode: item.itemCode,
      }
      current.variantAttributes = nextAttrs
      const specParts = [
        nextAttrs.accessoryCategory,
        nextAttrs.itemCode ? `Code: ${nextAttrs.itemCode}` : '',
        nextAttrs.dimensions,
      ].filter(Boolean)
      if (specParts.length > 0) current.specifications = specParts.join(' | ')
      rows[rowIndex] = current
      return { ...prev, [key]: rows }
    })
  }, [])

  const handleSaveNewAccessory = useCallback(async (name: string, category?: string, itemCode?: string) => {
    try {
      const res = await fetch('/api/boq/saved-accessories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, category, itemCode }),
      })
      const data = await res.json()
      if (data.success && data.item) {
        setBoqSavedAccessories((prev) => [...prev, data.item])
      }
    } catch (e) {
      console.error('Failed to save accessory item to library', e)
    }
  }, [])

  const loadAppliancePresetForSection = (cardKey: string, sectionId: string, subType: ApplianceSubType, quotationLineItemId?: string) => {
    const presetMap: Record<ApplianceSubType, RequisitionItemInput[]> = {
      CORE_APPLIANCES: SAMPLE_CORE_APPLIANCE_ITEMS,
    }
    const presetItems = presetMap[subType].map((item) => ({
      ...item,
      quotationLineItemId,
      variantAttributes: { ...(item.variantAttributes || {}), applianceSubType: subType },
    }))
    const key = sectionItemKey(cardKey, sectionId)
    setItemsMap((prev) => ({ ...prev, [key]: [...(prev[key] ?? []), ...presetItems] }))
  }

  const loadCeilingPresetForSection = (cardKey: string, sectionId: string, subType: CeilingSubType, quotationLineItemId?: string) => {
    const presetItems = (subType === 'ELECTRICAL_DEVICES' ? CEILING_ELECTRICAL_SCHEDULE : CEILING_LIGHTING_SCHEDULE)
      .map((item) => ({
        ...item,
        quotationLineItemId,
        variantAttributes: { ...(item.variantAttributes || {}), ceilingSubType: subType },
      }))
    const key = sectionItemKey(cardKey, sectionId)
    setItemsMap((prev) => ({ ...prev, [key]: [...(prev[key] ?? []), ...presetItems] }))
  }

  // ── Summary counts ──
  const requisitionItems = useMemo(() => flattenItems(itemsMap), [itemsMap])
  const totalMaterialRows = requisitionItems.length
  const extraRowCount = totalMaterialRows
  const categorySummary = useMemo(() => {
    const summary: Partial<Record<RequisitionWorkCategory, number>> = {}
    for (const item of requisitionItems) {
      const category = item.workCategory as RequisitionWorkCategory
      summary[category] = (summary[category] ?? 0) + 1
    }
    return Object.entries(summary)
      .map(([category, count]) => `${getWorkCategoryLabel(category)}: ${count}`)
      .join('  |  ')
  }, [requisitionItems])

  // ── Auto-save: debounced background save 30s after last change ──
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isAutoSavingRef = useRef(false)
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')

  useEffect(() => {
    // Don't auto-save if nothing has been added yet
    if (requisitionItems.length === 0) return
    // Don't auto-save if already submitted/in-procurement
    if (lastSavedStatus === 'SUBMITTED') return

    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current)
    autoSaveTimerRef.current = setTimeout(async () => {
      if (isAutoSavingRef.current) return
      isAutoSavingRef.current = true
      setAutoSaveStatus('saving')
      try {
        const res = await saveMaterialRequisition({
          leadId: lead.id,
          status: 'DRAFT',
          notes,
          items: requisitionItems,
        })
        if (res.success) {
          setLastSavedAt(new Date())
          setLastSavedStatus('DRAFT')
          setAutoSaveStatus('saved')
          setTimeout(() => setAutoSaveStatus('idle'), 3000)
        } else {
          setAutoSaveStatus('error')
        }
      } catch {
        setAutoSaveStatus('error')
      } finally {
        isAutoSavingRef.current = false
      }
    }, 30000) // 30 seconds after last change

    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current)
    }
  }, [requisitionItems, notes, lead.id, lastSavedStatus])

  // ── Save / Submit ──
  const saveRequisition = useCallback(async (status: SaveStatus = 'DRAFT', successMessage?: string) => {
    setSaveSuccess(null)
    setSaveError(null)
    try {
      const res = await saveMaterialRequisition({
        leadId: lead.id,
        status,
        notes,
        items: requisitionItems,
      })
      if (res.success) {
        setLastSavedAt(new Date())
        setLastSavedStatus(status)
        const msg = successMessage ??
          (status === 'SUBMITTED'
            ? 'Material requisition submitted to Procurement team successfully!'
            : 'Saved successfully')
        setSaveSuccess(msg)
        setSavedDialogMessage(status === 'SUBMITTED' ? 'Requisition Submitted!' : 'Saved successfully')
        setIsSavedDialogVisible(true)
        setTimeout(() => {
          setIsSavedDialogVisible(false)
        }, 1800)
        // Only refresh server state for status changes (submit/amendment), not for routine draft saves.
        // Refreshing on every draft save can cause Next.js to re-render server components and
        // lose unsaved in-progress edits if the DB write and client state diverge momentarily.
        if (status === 'SUBMITTED') {
          router.refresh()
        }
        return true
      }
      setSaveError(res.error || 'Failed to save material requisition.')
      return false
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Failed to save material requisition.')
      return false
    }
  }, [lead.id, notes, requisitionItems, router])

  const handleSave = useCallback((status: SaveStatus = 'DRAFT') => {
    if (status === 'SUBMITTED') {
      const pending = requisitionItems.filter((item) => item.variantAttributes?.sourceScheduleKey && item.variantAttributes?.sourceQuantityStatus === 'NEEDS_CONFIRMATION')
      if (pending.length) {
        setSaveError(`${pending.length} imported schedule ${pending.length === 1 ? 'quantity needs' : 'quantities need'} confirmation. Fill those quantities before submitting.`)
        setSaveSuccess(null)
        return
      }
      const groups = new Map<string, { label: string; expected: number; actual: number }>()
      for (const item of requisitionItems) {
        const attrs = item.variantAttributes
        if (!attrs?.sourceScheduleKey || !attrs.sourceQuantityGroup) continue
        const groupKey = `${item.quotationLineItemId || EXTRA_KEY}:${attrs.sourceScheduleKey}:${attrs.sourceQuantityGroup}`
        const group = groups.get(groupKey) ?? {
          label: attrs.sourceQuantityGroup === 'spot-light-allocation' ? 'Panel and spot light split' : 'Power supply split',
          expected: Number(attrs.sourceQuantityGroupTotal || 0),
          actual: 0,
        }
        group.actual += Number(item.netQuantity || 0)
        groups.set(groupKey, group)
      }
      const mismatch = [...groups.values()].find((group) => Math.abs(group.actual - group.expected) > 0.001)
      if (mismatch) {
        setSaveError(`${mismatch.label} must total ${mismatch.expected} pcs; current total is ${mismatch.actual} pcs.`)
        setSaveSuccess(null)
        return
      }
    }
    startTransition(() => {
      void saveRequisition(status)
    })
  }, [requisitionItems, saveRequisition, startTransition])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        handleSave('DRAFT')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleSave])

  const handleDownloadPdf = useCallback(async () => {
    if (totalMaterialRows === 0) {
      setSaveError('Add at least one material row before downloading the PDF.')
      return
    }

    setIsPdfGenerating(true)
    try {
      const saved = await saveRequisition('DRAFT', 'Draft saved. Requisition PDF is ready for download.')
      if (!saved) return

      const { default: jsPDF } = await import('jspdf')
      const { default: autoTable } = await import('jspdf-autotable')
      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
      const pageW = doc.internal.pageSize.getWidth()
      const pageH = doc.internal.pageSize.getHeight()
      const today = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
      const reqNo = existingRequisition?.requisitionNo || `DRAFT-${lead.id.slice(-6).toUpperCase()}`

      const logoImg = new Image()
      logoImg.src = '/Logo/interior-concept-logobg-removed.png'
      await new Promise((resolve) => {
        logoImg.onload = resolve
        logoImg.onerror = resolve
      })

      const pdfDoc = doc as unknown as PdfTableDoc
      const marginX = 10
      const topY = 34
      const bottomY = pageH - 18
      let cursorY = topY

      const drawChrome = () => {
        doc.setFillColor(255, 255, 255)
        doc.rect(0, 0, pageW, pageH, 'F')
        doc.addImage(logoImg, 'PNG', marginX, 10, 43.2, 8)
        doc.setDrawColor(31, 54, 61)
        doc.setLineWidth(0.7)
        doc.line(marginX, 23, pageW / 2 - 34, 23)
        doc.line(pageW / 2 + 34, 23, pageW - marginX, 23)
        doc.setTextColor(31, 54, 61)
        doc.setFont('times', 'italic')
        doc.setFontSize(12)
        doc.text('Material Requisition', pageW / 2, 24, { align: 'center' })
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(7)
        doc.setTextColor(100, 116, 139)
        doc.text(`Requisition: ${safePdfText(reqNo)} | Generated: ${today}`, pageW - marginX, 13, { align: 'right' })
        doc.setDrawColor(165, 124, 0)
        doc.setLineWidth(0.4)
        doc.line(marginX, pageH - 12, pageW - marginX, pageH - 12)
        doc.setTextColor(71, 85, 105)
        doc.setFont('helvetica', 'bold')
        doc.text('Aesthetic Interior Studio', marginX, pageH - 7)
        doc.setFont('helvetica', 'normal')
        doc.text('183, East Senpara, Begum Rokeya Soroni, 3rd floor, Mirpur 10, Dhaka-1216', marginX + 42, pageH - 7)
        doc.text('www.aestheticinteriorbd.com', pageW - marginX, pageH - 7, { align: 'right' })
      }

      const drawPageFooter = () => {
        const pageNum = pdfDoc.internal.getCurrentPageInfo().pageNumber
        const pageCount = pdfDoc.internal.getNumberOfPages()
        doc.setFontSize(6.5)
        doc.setTextColor(148, 163, 184)
        doc.text(`Page ${pageNum} of ${pageCount}`, pageW / 2, pageH - 3.5, { align: 'center' })
      }

      const ensureSpace = (height: number) => {
        if (cursorY + height <= bottomY) return
        doc.addPage()
        drawChrome()
        cursorY = topY
      }

      const drawSummary = () => {
        drawChrome()
        doc.setFillColor(248, 250, 252)
        doc.setDrawColor(226, 232, 240)
        doc.roundedRect(marginX, cursorY, pageW - marginX * 2, 26, 2, 2, 'FD')
        doc.setTextColor(15, 23, 42)
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(8.5)
        doc.text('Project / Client', marginX + 6, cursorY + 7)
        doc.text('Requisition Summary', pageW / 2 + 6, cursorY + 7)
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(7.4)
        doc.setTextColor(71, 85, 105)
        doc.text(`Client: ${safePdfText(lead.name)}`, marginX + 6, cursorY + 13)
        doc.text(`Phone: ${safePdfText(lead.phone)}`, marginX + 6, cursorY + 18)
        doc.text(`Location: ${safePdfText(lead.location)}`, marginX + 6, cursorY + 23)
        doc.text(`Status: ${lastSavedStatus === 'SUBMITTED' ? 'Submitted' : 'Draft'}`, pageW / 2 + 6, cursorY + 13)
        doc.text(`Sections: ${currentSlideSections.length}`, pageW / 2 + 6, cursorY + 18)
        doc.text(`Total Material Rows: ${totalMaterialRows}`, pageW / 2 + 6, cursorY + 23)
        cursorY += 33

        doc.setFillColor(239, 246, 255)
        doc.setDrawColor(191, 219, 254)
        doc.roundedRect(marginX, cursorY, pageW - marginX * 2, 14, 1.5, 1.5, 'FD')
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(7)
        doc.setTextColor(30, 64, 175)
        doc.text('Requisition Breakdown by Category', marginX + 5, cursorY + 5)
        doc.setFont('helvetica', 'normal')
        doc.setTextColor(71, 85, 105)
        doc.text(safePdfText(categorySummary || 'No category rows'), marginX + 5, cursorY + 10)
        cursorY += 20
      }

      const drawProductHeader = (title: string, meta: string, amount: number, index: number, isExtra = false) => {
        ensureSpace(18)
        doc.setFillColor(isExtra ? 255 : 243, isExtra ? 251 : 248, isExtra ? 235 : 247)
        doc.setDrawColor(isExtra ? 245 : 191, isExtra ? 158 : 219, isExtra ? 11 : 254)
        doc.roundedRect(marginX, cursorY, pageW - marginX * 2, 15, 2, 2, 'FD')
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(8.5)
        doc.setTextColor(isExtra ? 146 : 30, isExtra ? 64 : 64, isExtra ? 14 : 175)
        doc.text(isExtra ? 'EXTRA / GENERAL MATERIALS' : `PRODUCT ${index}`, marginX + 4, cursorY + 5)
        doc.setFontSize(9)
        doc.setTextColor(15, 23, 42)
        doc.text(doc.splitTextToSize(safePdfText(title), 145)[0] ?? safePdfText(title), marginX + 4, cursorY + 10.5)
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(7)
        doc.setTextColor(71, 85, 105)
        doc.text(safePdfText(meta), pageW - marginX - 4, cursorY + 5, { align: 'right' })
        if (!isExtra) {
          doc.setFont('helvetica', 'bold')
          doc.text(safePdfText(formatBdtRounded(amount)), pageW - marginX - 4, cursorY + 10.5, { align: 'right' })
        }
        cursorY += 19
      }

      const drawSection = (section: CardSection, rows: RequisitionItemInput[]) => {
        if (rows.length === 0) return
        const table = buildSectionPdfTable(section, rows)
        ensureSpace(24)
        doc.setFillColor(table.color[0], table.color[1], table.color[2])
        doc.roundedRect(marginX + 4, cursorY, pageW - marginX * 2 - 8, 9, 1.5, 1.5, 'F')
        doc.setTextColor(255, 255, 255)
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(7.4)
        doc.text(`Section type: ${cleanPdfLabel(getSectionTypeLabel(section))}`, marginX + 8, cursorY + 5.8)
        doc.setFont('helvetica', 'normal')
        doc.text(`${rows.length} material ${rows.length === 1 ? 'row' : 'rows'}`, pageW - marginX - 8, cursorY + 5.8, { align: 'right' })
        cursorY += 11

        const tableStartPage = pdfDoc.internal.getCurrentPageInfo().pageNumber

        autoTable(doc, {
          startY: cursorY,
          head: [table.head],
          body: table.body,
          theme: 'grid',
          headStyles: {
            fillColor: table.color,
            textColor: [255, 255, 255],
            fontStyle: 'bold',
            fontSize: 6.4,
            cellPadding: 1.7,
          },
          bodyStyles: {
            fontSize: 6.2,
            textColor: [15, 23, 42],
            cellPadding: 1.5,
            lineColor: [226, 232, 240],
            lineWidth: 0.1,
          },
          alternateRowStyles: { fillColor: [248, 250, 252] },
          columnStyles: table.columnStyles,
          margin: { left: marginX + 4, right: marginX + 4, top: topY, bottom: 18 },
          willDrawPage: () => {
            const currentPage = pdfDoc.internal.getCurrentPageInfo().pageNumber
            if (currentPage !== tableStartPage) {
              drawChrome()
            }
          },
          didDrawPage: () => {
            drawPageFooter()
          },
        })
        cursorY = (pdfDoc.lastAutoTable?.finalY ?? cursorY) + 5
      }

      drawSummary()

      const extraSections = sectionsMap[EXTRA_KEY] ?? []
      const hasExtraRows = extraSections.some((section) => (itemsMap[sectionItemKey(EXTRA_KEY, section.id)] ?? []).length > 0)
      if (hasExtraRows) {
        extraSections.forEach((section) => {
          drawSection(section, itemsMap[sectionItemKey(EXTRA_KEY, section.id)] ?? [])
        })
      }

      if (notes.trim()) {
        ensureSpace(22)
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(8)
        doc.setTextColor(15, 23, 42)
        doc.text('Factory Notes', marginX, cursorY)
        doc.setFont('helvetica', 'normal')
        doc.setTextColor(71, 85, 105)
        doc.text(doc.splitTextToSize(safePdfText(notes), pageW - marginX * 2), marginX, cursorY + 5)
      }

      drawPageFooter()
      doc.save(`material-requisition-${safeFilePart(lead.name)}-${safeFilePart(reqNo)}.pdf`)
    } catch (error) {
      console.error(error)
      setSaveError('Failed to generate requisition PDF. Please try again.')
    } finally {
      setIsPdfGenerating(false)
    }
  }, [
    categorySummary,
    currentSlideSections.length,
    existingRequisition?.requisitionNo,
    extraRowCount,
    lastSavedStatus,
    lead.id,
    lead.location,
    lead.name,
    lead.phone,
    lineItems,
    itemsMap,
    notes,
    saveRequisition,
    sectionsMap,
    totalMaterialRows,
  ])

  const currentSlideRowsCount = useMemo(() => {
    return currentSlideSections.reduce((sum, s) => sum + getRowsForSection(currentCardKey, s.id).length, 0)
  }, [currentSlideSections, currentCardKey, itemsMap])

  /* ── RENDER ── */
  return (
    <div className="p-4 md:p-6 space-y-4 w-full pb-40">
      {/* ── Global Autocomplete Lists ── */}
      <BoardDatalists />

      {/* ── Top Bar ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/80 pb-4">
        <div className="space-y-1">
          <Link
            href="/crm/boq/assigned-task"
            className="inline-flex items-center text-xs font-medium text-muted-foreground hover:text-foreground mb-1 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back to Assigned Tasks
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <Boxes className="w-6 h-6 text-primary" />
            Material Requisition Builder
          </h1>
          <p className="text-xs text-muted-foreground flex flex-wrap items-center gap-2">
            <span>Project: <strong className="text-foreground">{lead.name}</strong></span>
            <span>•</span>
            <span>Phone: {lead.phone || 'N/A'}</span>
            <span>•</span>
            <span>Location: {lead.location || 'N/A'}</span>
          </p>
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Auto-save status indicator */}
          {autoSaveStatus === 'saving' && (
            <span className="text-[11px] text-muted-foreground animate-pulse">Auto-saving…</span>
          )}
          {autoSaveStatus === 'saved' && (
            <span className="text-[11px] text-emerald-600 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" /> Auto-saved
            </span>
          )}
          {lastSavedAt && autoSaveStatus === 'idle' && (
            <span className="text-[11px] text-muted-foreground hidden md:inline">
              Last saved: {lastSavedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
          <button
            onClick={() => handleSave('DRAFT')}
            disabled={isPending}
            className="inline-flex items-center justify-center rounded-lg border border-input bg-background px-4 py-2 text-sm font-semibold text-foreground shadow-xs hover:bg-accent transition-colors disabled:opacity-50"
          >
            <Save className="w-4 h-4 mr-2 text-amber-500" />
            Save Draft
            <span className="ml-2 rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">Ctrl+S</span>
          </button>
          <button
            onClick={() => setIsPdfModalOpen(true)}
            disabled={isPending || totalMaterialRows === 0}
            className="inline-flex items-center justify-center rounded-lg border border-input bg-background px-4 py-2 text-sm font-semibold text-foreground shadow-xs hover:bg-accent transition-colors disabled:opacity-50"
          >
            <Receipt className="w-4 h-4 mr-2 text-blue-600" />
            Requisition PDF
          </button>
          <button
            onClick={() => handleSave('SUBMITTED')}
            disabled={isPending || totalMaterialRows === 0}
            className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            <Send className="w-4 h-4 mr-2" />
            Submit Requisition
          </button>
        </div>
      </div>

      {/* ── Success Banner ── */}
      {saveSuccess && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 dark:text-emerald-200 text-sm flex items-center gap-2.5">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
          {saveSuccess}
        </div>
      )}

      {saveError && (
        <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-sm flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          {saveError}
        </div>
      )}

      {/* ── Procurement Rejection Banner ── */}
      {existingRequisition?.status === 'REJECTED' && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-900 dark:text-rose-200 text-sm space-y-1">
          <div className="flex items-center gap-2 font-bold text-rose-700 dark:text-rose-300">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>Requisition Rejected by Procurement Department</span>
          </div>
          <p className="text-xs pl-7">
            Reason: <strong className="font-semibold">{existingRequisition.rejectionReason || 'Please review and adjust specifications before resubmitting.'}</strong>
          </p>
          <p className="text-[11px] pl-7 text-muted-foreground">
            Update the material rows and click &quot;Submit Requisition&quot; again to resend for procurement review.
          </p>
        </div>
      )}

      {/* ── In Procurement Active Banner & Amendment ── */}
      {existingRequisition?.status === 'IN_PROCUREMENT' && (
        <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-900 dark:text-blue-200 text-sm space-y-1">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-blue-700 dark:text-blue-300">
              <Truck className="w-5 h-5 flex-shrink-0" />
              <span>Requisition is In Active Procurement</span>
            </div>
            <button
              onClick={() => setIsAmendmentModalOpen(true)}
              className="px-3 py-1 text-xs font-semibold rounded bg-blue-600 hover:bg-blue-700 text-white shrink-0"
            >
              + Propose BOQ Amendment
            </button>
          </div>
          <p className="text-xs">
            Purchase orders are currently active. Direct overwrite is locked. If site engineer or architect changed requirements, click &quot;Propose BOQ Amendment&quot; to notify the procurement team.
          </p>
        </div>
      )}

      {/* ── Unified Lead Requisition Summary Strip ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        <div className="rounded-lg border border-blue-500/25 bg-blue-500/[0.04] px-3.5 py-2 flex items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-6 h-6 rounded-md bg-blue-500/15 text-blue-700 dark:text-blue-300 flex items-center justify-center shrink-0">
              <Layers className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-blue-950 dark:text-blue-200 block">
                Standalone Lead Requisition
              </span>
              <span className="text-[10px] text-blue-700/80 dark:text-blue-300/80 font-medium truncate block">
                All materials together — no floor or quotation grouping
              </span>
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className="text-sm font-black text-blue-950 dark:text-blue-100">
              {currentSlideSections.length} <span className="text-xs font-normal text-muted-foreground">sections</span>
            </span>
          </div>
        </div>

        <div className="rounded-lg border border-purple-500/25 bg-purple-500/[0.04] px-3.5 py-2 flex items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-6 h-6 rounded-md bg-purple-500/15 text-purple-700 dark:text-purple-300 flex items-center justify-center shrink-0">
              <Package className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-purple-950 dark:text-purple-200 block">
                Total Material Specs
              </span>
              <span className="text-[10px] text-purple-700/80 dark:text-purple-300/80 font-medium truncate block">
                {categorySummary || 'Add sections below to begin'}
              </span>
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className="text-sm font-black text-purple-950 dark:text-purple-100">
              {totalMaterialRows} <span className="text-xs font-normal text-muted-foreground">rows</span>
            </span>
          </div>
        </div>
      </div>


      {/* ── Saved Successfully Timed Alert Dialog (Portaled to document.body for full-screen coverage) ── */}
      {isSavedDialogVisible && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-md animate-in fade-in duration-200"
          style={{ minHeight: '100dvh', width: '100vw' }}
          onClick={() => setIsSavedDialogVisible(false)}
        >
          <div
            className="relative bg-card border-2 border-emerald-500/40 rounded-2xl sm:rounded-3xl p-6 sm:p-8 shadow-2xl flex flex-col items-center text-center max-w-[340px] sm:max-w-sm w-full animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-3.5 shadow-inner">
              <CheckCircle2 className="w-8 h-8 sm:w-9 sm:h-9" />
            </div>
            <h3 className="text-base sm:text-lg font-black text-foreground tracking-tight">
              {savedDialogMessage}
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1.5 leading-relaxed">
              All material changes are saved successfully.
            </p>
            <button
              type="button"
              onClick={() => setIsSavedDialogVisible(false)}
              className="mt-4 px-5 py-1.5 rounded-full text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors cursor-pointer"
            >
              OK
            </button>
          </div>
        </div>,
        document.body
      )}

      {/* ── Add Section Modal ── */}
      <AddSectionModal
        isOpen={isAddSectionModalOpen}
        onClose={() => setIsAddSectionModalOpen(false)}
        productTitle={currentSlide?.title ?? 'Lead Requisition'}
        lineItem={undefined}
        onAdd={(cat, wpSub, cabSub, accSub, appSub, ceilSub, includeSchedule) => {
          addSection(
            currentCardKey,
            cat,
            wpSub,
            cabSub,
            accSub,
            appSub,
            ceilSub,
            undefined,
            includeSchedule
          )
        }}
      />

      {/* ── Requisition PDF Export Modal ── */}
      <RequisitionPdfExportModal
        isOpen={isPdfModalOpen}
        onClose={() => setIsPdfModalOpen(false)}
        lead={lead}
        requisitionNo={existingRequisition?.requisitionNo || `REQ-${lead.id.slice(-6).toUpperCase()}`}
        lineItems={lineItems}
        areas={areas}
        sectionsMap={sectionsMap}
        itemsMap={itemsMap}
        notes={notes}
      />

      {/* ── BOQ Requisition Amendment Modal (Portaled to document.body for full-screen coverage) ── */}
      {isAmendmentModalOpen && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-md animate-in fade-in duration-200"
          style={{ minHeight: '100dvh', width: '100vw' }}
        >
          <div className="w-full max-w-md rounded-2xl bg-card border border-border p-6 shadow-2xl space-y-4">
            <div className="space-y-1">
              <h3 className="text-base font-bold text-foreground">
                Propose BOQ Requisition Amendment
              </h3>
              <p className="text-xs text-muted-foreground">
                This requisition is already under active procurement. Submit an amendment note detailing what material specifications or quantities have changed so the procurement team can adjust orders.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">
                Change Description / Reason *
              </label>
              <textarea
                rows={4}
                value={amendmentText}
                onChange={(e) => setAmendmentText(e.target.value)}
                placeholder="e.g. Project engineer increased tile requirement from 100 to 120 pcs due to pattern layout change."
                className="w-full rounded-md border border-input bg-background p-2.5 text-xs text-foreground focus:outline-hidden focus:ring-1 focus:ring-ring"
                autoFocus
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setIsAmendmentModalOpen(false)
                  setAmendmentText('')
                }}
                disabled={isSubmittingAmendment}
                className="rounded-lg border border-input px-3 py-1.5 text-xs font-semibold hover:bg-accent"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!amendmentText.trim()) return
                  setIsSubmittingAmendment(true)
                  try {
                    const res = await createBoqAmendment(lead.id, amendmentText)
                    if (res.success) {
                      setSaveSuccess('Amendment request submitted to Procurement team.')
                      setIsAmendmentModalOpen(false)
                      setAmendmentText('')
                      router.refresh()
                    } else {
                      setSaveError(res.error || 'Failed to submit amendment.')
                    }
                  } catch (e) {
                    setSaveError(e instanceof Error ? e.message : 'Error submitting amendment.')
                  } finally {
                    setIsSubmittingAmendment(false)
                  }
                }}
                disabled={isSubmittingAmendment || !amendmentText.trim()}
                className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {isSubmittingAmendment ? 'Submitting...' : 'Submit Amendment'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ── Used Materials Palette (Project Scope Reuse with Drag & Drop) ── */}
      <UsedMaterialsPalette
        isOpen={isUsedPaletteOpen}
        onClose={() => setIsUsedPaletteOpen(false)}
        leadId={lead.id}
        itemsMap={itemsMap}
        sectionsMap={sectionsMap}
        productSlides={productSlides}
        activeSection={activeSectionObj}
        currentCardKey={currentCardKey}
        onInsertItem={(item, targetSectionId) => handlePasteItemToSection(item, targetSectionId)}
      />

      {/* ── Quick Actions Bar ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-card p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsAddSectionModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-bold text-primary-foreground shadow-2xs hover:bg-primary/90 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Section (Wall Panelling, Cabinets, Hardware...)</span>
          </button>

          <button
            onClick={() => setIsUsedPaletteOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-800 dark:text-amber-300 shadow-2xs hover:bg-amber-500/20 transition-colors cursor-pointer"
            title="Open Used Materials in this Project (Drag & Drop to reuse)"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>Used Materials</span>
          </button>
        </div>

        <div className="text-xs text-muted-foreground font-medium">
          {currentSlideSections.length} section{currentSlideSections.length === 1 ? '' : 's'} • {totalMaterialRows} material row{totalMaterialRows === 1 ? '' : 's'}
        </div>
      </div>

      {/* ── Unified Lead Requisition Canvas ── */}
      <div className="space-y-5">
        {currentSlideSections.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-border/80 bg-card/50 p-10 text-center space-y-3">
            <Package className="w-9 h-9 mx-auto text-muted-foreground/40" />
            <div>
              <h4 className="text-sm font-bold text-foreground">No material sections added yet for {lead.name}.</h4>
              <p className="text-xs text-muted-foreground mt-1">
                Add Wall Panelling (boards, louvers, hardware, adhesives), Cabinets, Accessories, or any other category together in one place.
              </p>
            </div>
            <button
              onClick={() => setIsAddSectionModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add First Section
            </button>
          </div>
        ) : (
          currentSlideSections.map((section) => (
            <SectionBlock
              key={section.id}
              section={section}
              rows={getRowsForSection(currentCardKey, section.id)}
              onChange={(ri, field, val) => updateRow(currentCardKey, section.id, ri, field, val)}
              onUpdateVariant={(ri, field, val) => updateVariant(currentCardKey, section.id, ri, field, val)}
              onAddRow={() => addRow(currentCardKey, section.id, undefined)}
              onRemoveRow={(ri) => removeRow(currentCardKey, section.id, ri)}
              onLoadPreset={(subType) => loadPresetForSection(currentCardKey, section.id, subType, undefined)}
              onLoadCabinetPreset={(subType) => loadCabinetPresetForSection(currentCardKey, section.id, subType, undefined)}
              onLoadAccessoryPreset={(subType) => loadAccessoryPresetForSection(currentCardKey, section.id, subType, undefined)}
              onLoadAppliancePreset={(subType) => loadAppliancePresetForSection(currentCardKey, section.id, subType, undefined)}
              onLoadCeilingPreset={(subType) => loadCeilingPresetForSection(currentCardKey, section.id, subType, undefined)}
              onToggleCollapse={() => toggleSectionCollapse(currentCardKey, section.id)}
              onRemove={() => removeSection(currentCardKey, section.id)}
              boqSavedAccessories={boqSavedAccessories}
              onSelectSavedAccessory={(ri, item) => handleSelectSavedAccessory(currentCardKey, section.id, ri, item)}
              onSaveNewSavedAccessory={handleSaveNewAccessory}
              onPasteItem={(item) => handlePasteItemToSection(item, section.id, currentCardKey)}
            />
          ))
        )}

        <div className="rounded-xl border border-dashed border-border/80 bg-card/60 p-4 text-center">
          <button
            onClick={() => setIsAddSectionModalOpen(true)}
            className="inline-flex items-center gap-2 text-xs font-bold text-primary hover:text-primary/80 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Another Section
          </button>
        </div>
      </div>

      {/* ── Requisition Notes ── */}
      <div className="rounded-xl border border-border/80 bg-card p-4 shadow-xs space-y-2">
        <label className="text-xs font-bold text-foreground uppercase tracking-wider">
          Requisition Remarks / Special Factory Notes
        </label>
        <textarea
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="e.g. Waterproof BWP grade required for kitchen sink area. Material delivery target Oct 20."
          className="w-full bg-background border border-input rounded-md p-2.5 text-xs text-foreground focus:ring-1 focus:ring-primary shadow-xs"
        />
      </div>

      {/* ── Always-visible Bottom Workspace Bar (Contextual Smart Bar) ── */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-border/80 bg-background/95 px-4 py-2.5 shadow-2xl backdrop-blur-md md:px-6">
        <div className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center justify-between gap-3">
          {/* Left: Lead Requisition summary */}
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1.5 text-xs font-bold text-primary shadow-2xs">
              <Layers className="w-3.5 h-3.5" />
              <span className="truncate max-w-[180px] font-semibold">{lead.name}</span>
              <span className="text-[10px] opacity-80">({totalMaterialRows} rows)</span>
            </div>
          </div>

          {/* Center: Contextual Action Buttons ("Which section it will hit") */}
          <div className="flex flex-wrap items-center gap-2">
            {activeSectionObj ? (
              <>
                {/* Target section badge */}
                <div className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-muted/60 border border-border/60 text-xs">
                  <Target className="w-3.5 h-3.5 text-primary animate-pulse" />
                  <span className="text-muted-foreground font-medium">Target:</span>
                  <span className="font-bold text-foreground truncate max-w-[200px]">
                    {activeSectionName}
                  </span>
                </div>

                {/* Add Material to active section button */}
                <button
                  onClick={() => {
                    if (activeSectionObj) {
                      addRow(
                        currentCardKey,
                        activeSectionObj.id,
                        undefined
                      )
                      if (activeSectionObj.collapsed) {
                        toggleSectionCollapse(currentCardKey, activeSectionObj.id)
                      }
                      setTimeout(() => {
                        document.getElementById(`section-dom-${activeSectionObj.id}`)?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'nearest',
                        })
                      }, 50)
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 text-xs font-bold shadow-sm transition-colors"
                  title={`Add a material row to ${activeSectionName}`}
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Material</span>
                  <span className="hidden sm:inline font-semibold opacity-90">({activeSectionName})</span>
                </button>

                {/* Add Section button */}
                <button
                  onClick={() => setIsAddSectionModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-card hover:bg-muted px-3 py-1.5 text-xs font-bold text-foreground shadow-2xs transition-colors"
                  title="Add a new section to this product"
                >
                  <Plus className="w-3.5 h-3.5 text-primary" />
                  <span>Add Section</span>
                </button>
              </>
            ) : (
              <button
                onClick={() => setIsAddSectionModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-1.5 text-xs font-bold shadow-sm transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add First Section to this Product</span>
              </button>
            )}

            {/* Used Materials trigger in Bottom Bar */}
            <button
              onClick={() => setIsUsedPaletteOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-800 dark:text-amber-300 transition-colors shadow-2xs cursor-pointer"
              title="Open Used Materials in this Project (Drag & drop to reuse)"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span className="hidden sm:inline">Used Materials</span>
            </button>
          </div>

          {/* Right: Save / Submit / PDF */}
          <div className="flex items-center gap-2 ml-auto">
            <button
              onClick={() => handleSave('DRAFT')}
              disabled={isPending}
              className="inline-flex items-center justify-center rounded-lg border border-input bg-card px-3 py-1.5 text-xs font-semibold text-foreground shadow-2xs transition-colors hover:bg-muted disabled:opacity-50"
            >
              <Save className="mr-1.5 h-3.5 w-3.5 text-amber-500" />
              <span className="hidden sm:inline">Save</span> Draft
              <span className="ml-1.5 hidden xl:inline rounded border border-border bg-muted px-1 py-0.5 text-[9px] font-bold text-muted-foreground">
                Ctrl+S
              </span>
            </button>
            <button
              onClick={() => setIsPdfModalOpen(true)}
              disabled={isPending || totalMaterialRows === 0}
              className="inline-flex items-center justify-center rounded-lg border border-input bg-card px-3 py-1.5 text-xs font-semibold text-foreground shadow-2xs transition-colors hover:bg-muted disabled:opacity-50"
            >
              <Receipt className="mr-1.5 h-3.5 w-3.5 text-blue-600" />
              PDF
            </button>
            <button
              onClick={() => handleSave('SUBMITTED')}
              disabled={isPending || totalMaterialRows === 0}
              className="inline-flex items-center justify-center rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground shadow transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              <Send className="mr-1.5 h-3.5 w-3.5" />
              <span className="hidden sm:inline">Submit</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

