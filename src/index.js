/**
 * Zx public API.
 * @module zx
 */

import { registerChecklistFieldAdapter } from './components/checklist/field-adapter.js';
import { registerCodeEditorFieldAdapter } from './components/code-editor/field-adapter.js';
import { registerDatePickerFieldAdapters } from './components/date-picker/field-adapter.js';
import { registerDateRangeFieldAdapter } from './components/date-picker/range-field-adapter.js';
import { registerDateboxFieldAdapters } from './components/datebox/field-adapter.js';
import { registerFieldUploadAdapter } from './components/field-upload/field-adapter.js';
import { registerMultiValueEditorFieldAdapter } from './components/multi-value-editor/field-adapter.js';
import { registerNumberFieldAdapter } from './components/number-field/field-adapter.js';
import { registerRatingFieldAdapter } from './components/rating/field-adapter.js';
import { registerSelectFieldAdapter } from './components/select/field-adapter.js';
import { registerSliderFieldAdapter } from './components/slider/field-adapter.js';
import { registerTagPickerFieldAdapter } from './components/tag-picker/field-adapter.js';
import { registerTimeboxFieldAdapter } from './components/timebox/field-adapter.js';
import { registerToggleFieldAdapter } from './components/toggle/field-adapter.js';
import { registerValueListFieldAdapter } from './components/value-list/field-adapter.js';

/**
 * Registers every component-backed Field adapter. Calling this function repeatedly is safe.
 * @returns {void}
 */
export function registerFieldAdapters() {
  registerSelectFieldAdapter();
  registerChecklistFieldAdapter();
  registerCodeEditorFieldAdapter();
  registerDateboxFieldAdapters();
  registerDatePickerFieldAdapters();
  registerDateRangeFieldAdapter();
  registerTimeboxFieldAdapter();
  registerValueListFieldAdapter();
  registerMultiValueEditorFieldAdapter();
  registerFieldUploadAdapter();
  registerToggleFieldAdapter();
  registerNumberFieldAdapter();
  registerRatingFieldAdapter();
  registerTagPickerFieldAdapter();
  registerSliderFieldAdapter();
}

registerFieldAdapters();

export { Component } from './core/component.js';
export {
  h, htmlEscape, resolveElement, highlightMatch,
  __, compactElement, fragment, parseCompactTag, applyCompactProperties,
  appendContent, appendCompact, appendCompactChild,
  onCompactEvent, offCompactEvent, fireCompactEvent
} from './core/dom.js';
export { position } from './core/position.js';
export { breakpoints, breakpointOf, matchBreakpoint, onBreakpoint } from './core/breakpoint.js';
export { MOTION_ATTRIBUTE, afterMotion, animate, flip, prefersReducedMotion, watchMotion } from './core/motion.js';
export { Http, zeyosService, parseResult } from './core/http.js';
export { setTranslator, setLanguage, getLanguage, translate, translatePlural, printf, defaultMessages } from './core/i18n.js';
export { focusTrap, rovingTabindex, typeahead } from './core/keyboard.js';
export {
  formatDate, parseDate, clampDate, isSameDay, addDays, addMonths, getWeekStart
} from './core/date.js';
export {
  icon, icons, iconAliases, iconNames, registerIcons, ICON_SIZE,
  configureIcons, getIconConfig, useFontAwesome, useBuiltinIcons, loadFontAwesome
} from './core/icons.js';
export {
  faStyles, faFamilies, faNames, faIconClasses, parseIconSpec, kitUrl, loadFontAwesomeKit
} from './core/fontawesome.js';
export {
  debounce, throttle, uid, deepMerge, isElement, clamp, toArray, groupBy, sortBy, uniqueBy,
  escapeRegExp
} from './core/util.js';
export {
  formatNumber, formatCurrency, formatPercent, formatFileSize, formatRelativeTime
} from './core/format.js';
export { storage } from './core/storage.js';
export { toCsv, downloadBlob, copyToClipboard } from './core/export.js';
export { defineElements } from './elements/define.js';
export { button, buttonGroup, setButtonBusy, setButtonLabel } from './components/button/button.js';
export { BADGE_TONES, badge, badgeGroup } from './components/badge/badge.js';
export { kbd, keyLabels } from './components/kbd/kbd.js';
export { CheckButton } from './components/check-button/check-button.js';
export { emptyState } from './components/empty-state/empty-state.js';
export { spinner } from './components/loading/spinner.js';
export { ProgressBar } from './components/loading/progress-bar.js';
export { InlineLoading } from './components/loading/inline-loading.js';
export { skeleton, skeletonText, skeletonTable } from './components/skeleton/skeleton.js';
export { stack, grid, aspect } from './components/layout/layout.js';
export { truncate, isTruncated } from './components/truncate/truncate.js';
export { copyButton } from './components/copy/copy-button.js';
export { CopyInput } from './components/copy/copy-input.js';
export { proseAnchors, sectionHref } from './components/prose/prose.js';
export { CodeEditor, indentSelection, editorPosition } from './components/code-editor/code-editor.js';
export { Toolbar } from './components/toolbar/toolbar.js';
export { Toggle } from './components/toggle/toggle.js';
export { Groupbox } from './components/groupbox/groupbox.js';
export { Card } from './components/card/card.js';
export { StatTile, statTile } from './components/stat-tile/stat-tile.js';
export { Aurora } from './components/aurora/aurora.js';
export { Panel } from './components/panel/panel.js';
export { MasterPanel } from './components/master-panel/master-panel.js';
export {
  SplitView, clampSize, resolveSize, snapSize
} from './components/split-view/split-view.js';
export { Dock } from './components/dock/dock.js';
export { Tabbox } from './components/tabbox/tabbox.js';
export { NavigationBar } from './components/navigation-bar/navigation-bar.js';
export { Stepper } from './components/stepper/stepper.js';
export { Breadcrumb } from './components/breadcrumb/breadcrumb.js';
export { Pagination, fitPageSize, paginationRange } from './components/pagination/pagination.js';
export { Search } from './components/search/search.js';
export { AppIcon, appIcon } from './components/app-icon/app-icon.js';
export { Launcher, rankLauncherItems } from './components/launcher/launcher.js';
export { AVATAR_TONES, Avatar, avatarInitials, avatarTone } from './components/avatar/avatar.js';
export {
  AGENT_BODIES, AGENT_EXPRESSIONS, AGENT_EYES, AGENT_MOUTHS, AgentAvatar, agentFace, agentTraits
} from './components/agent-avatar/agent-avatar.js';
export {
  EntityRef, normalizeEntityRef, normalizeEntityRefLink,
  normalizeEntityRefMetadata, normalizeEntityRefActions
} from './components/entity-ref/entity-ref.js';
export { FileItem, normalizeFileItem } from './components/file-item/file-item.js';
export { FileList, normalizeFileListItems } from './components/file-list/file-list.js';
export {
  ActivityItem, resolveActivityActions, normalizeActivityAction, normalizeActivityTimestamp
} from './components/activity-item/activity-item.js';
export {
  ActivityList, groupActivityItems, normalizeActivityItems
} from './components/activity-list/activity-list.js';
export { BlockView, renderBlocks } from './components/block-view/block-view.js';
export { blocksToMarkdown, blocksToText } from './internal/agent-model.js';
export { RunStatus } from './components/run-status/run-status.js';
export { Composer } from './components/composer/composer.js';
export { PromptStarters } from './components/prompt-starters/prompt-starters.js';
export { ApprovalCard } from './components/approval-card/approval-card.js';
export { RunTrace } from './components/run-trace/run-trace.js';
export { SourceList } from './components/source-list/source-list.js';
export { AgentThread } from './components/agent-thread/agent-thread.js';
export { UI_MESSAGE_STREAM_VERSION, connectUiMessageStream } from './components/agent-thread/ui-message-stream.js';
export { AG_UI_VERSION, connectAgUi } from './components/agent-thread/ag-ui.js';
export { Surface, openSurface } from './components/surface/surface.js';
export { elicit } from './components/surface/elicit.js';
export { MCP_ELICITATION_VERSION, elicitationHandler } from './components/surface/mcp.js';
export { surfaceText } from './components/surface/text.js';
export { AccountMenu } from './components/account-menu/account-menu.js';
export { WorkspaceSwitcher } from './components/workspace-switcher/workspace-switcher.js';
export { normalizeAppItems } from './internal/app-rail.js';
export { ModuleBar, partitionModules, resolveModuleColor } from './components/module-bar/module-bar.js';
export { AppSidebar, presentationGlyph } from './components/app-sidebar/app-sidebar.js';
export { appNavLauncherItems } from './components/app-sidebar/nav-launcher-items.js';
export { Message, messageStackLayout } from './components/message/message.js';
export { Modal } from './components/modal/modal.js';
export { Dialog } from './components/dialog/dialog.js';
export { Sheet } from './components/sheet/sheet.js';
export { SheetStack } from './components/sheet/sheet-stack.js';
export { Dropdown } from './components/dropdown/dropdown.js';
export { Tooltip, tooltip, describe } from './components/tooltip/tooltip.js';
export { MenuButton } from './components/menu-button/menu-button.js';
export { ContextMenu } from './components/context-menu/context-menu.js';
export { Select } from './components/select/select.js';
export { statusIcon, priorityIcon } from './components/select/glyphs.js';
export { canonicalLocale } from './components/select/locale.js';
export { flag, flagEmoji, supportsFlagEmoji, COUNTRY_CODES } from './components/flag/flag.js';
export { Checklist } from './components/checklist/checklist.js';
export { TagPicker } from './components/tag-picker/tag-picker.js';
export { NumberField, parseNumber, snapNumber } from './components/number-field/number-field.js';
export { Rating } from './components/rating/rating.js';
export { Slider, stepPrecision } from './components/slider/slider.js';
export { DatePicker } from './components/date-picker/date-picker.js';
export { MonthPicker } from './components/date-picker/month-picker.js';
export { TimePicker } from './components/date-picker/time-picker.js';
export { Datebox, DateTimeBox, dateboxFormats } from './components/datebox/datebox.js';
export {
  DateRangePicker, clampRange, defaultDateRangePresets, normalizeRange, rangeNights, rangeStateOf
} from './components/date-picker/date-range-picker.js';
export {
  DateRangeBox, formatRangeText, parseRangeText
} from './components/datebox/date-range-box.js';
export { Timebox, splitTime, joinTime } from './components/timebox/timebox.js';
export { Calendar } from './components/calendar/calendar.js';
export {
  CALENDAR_VIEWS, addCalendarDays, addCalendarMonths, calendarDayDifference, calendarDayKey,
  calendarEventIntersects, calendarEventSpansDays, calendarPageDate, calendarRange,
  cloneCalendarEvent, layoutCalendarSpans, layoutTimedCalendarEvents, normalizeCalendarEvents,
  shiftCalendarEvent, startOfCalendarDay, startOfCalendarWeek
} from './components/calendar/calendar-model.js';
export {
  RecordView, normalizeViewFields, reconcileFieldOrder, moveViewField,
  readViewField, renderViewField, sortViewRecords, normalizeViewState, viewRecordId
} from './components/view/record-view.js';
export { Table, reorderTableRows } from './components/table/table.js';
export { TableView } from './components/table-view/table-view.js';
export { CardView } from './components/card-view/card-view.js';
export { KanbanView } from './components/kanban-view/kanban-view.js';
export {
  absoluteKanbanIndex, allowsKanbanTransition, createKanbanHistory, evaluateKanbanMove,
  kanbanSearchTerms, locateKanbanRecord, matchesKanbanSearch, normalizeKanbanRules,
  reorderKanbanRecords, resolveKanbanRules
} from './components/kanban-view/kanban-policy.js';
export {
  createKanbanAvatars, createKanbanCardHead, createKanbanIndicator, createKanbanProgress,
  kanbanAvatarLimit, resolveKanbanAssignees, resolveKanbanIndicator, resolveKanbanProgress
} from './components/kanban-view/kanban-card.js';
export { Grid, billingColumns, isBillingLine } from './components/grid/grid.js';
export {
  Chart, ChartJsAdapter, chartSummaryModel, chartSummaryTable, cloneChartValue, isEmptyChartData
} from './components/chart/chart.js';
export { SvgChartAdapter } from './components/chart/svg-adapter.js';
export { TreeView } from './components/tree/tree.js';
export { Finder } from './components/finder/finder.js';
export { DataFilter } from './components/data-filter/data-filter.js';
export {
  FilterPanel, isActiveValue, pruneValue, serializeFilterValue
} from './components/filter-panel/filter-panel.js';
export { SortControl } from './components/sort-control/sort-control.js';
export { ListToolbar } from './components/list-toolbar/list-toolbar.js';
export { ViewSettings } from './components/view-settings/view-settings.js';
export { Filter } from './components/filter/filter.js';
export {
  filterOperators, filterCalendarOperators, emptyFilterAst, filterCondition, filterGroup,
  parseFilterAst, cloneFilterAst, stringifyFilterAst, validateFilterAst
} from './components/filter/filter-model.js';
export { Field } from './components/field/field.js';
export { Fieldset } from './components/fieldset/fieldset.js';
export { Form } from './components/form/form.js';
export { Questionnaire } from './components/questionnaire/questionnaire.js';
export { ValueList } from './components/value-list/value-list.js';
export { MultiValueEditor } from './components/multi-value-editor/multi-value-editor.js';
export { FieldUpload } from './components/field-upload/field-upload.js';
