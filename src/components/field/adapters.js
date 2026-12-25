import { registerChecklistFieldAdapter } from '../checklist/field-adapter.js';
import { registerCodeEditorFieldAdapter } from '../code-editor/field-adapter.js';
import { registerDatePickerFieldAdapters } from '../date-picker/field-adapter.js';
import { registerDateRangeFieldAdapter } from '../date-picker/range-field-adapter.js';
import { registerDateboxFieldAdapters } from '../datebox/field-adapter.js';
import { registerFieldUploadAdapter } from '../field-upload/field-adapter.js';
import { registerMultiValueEditorFieldAdapter } from '../multi-value-editor/field-adapter.js';
import { registerNumberFieldAdapter } from '../number-field/field-adapter.js';
import { registerRatingFieldAdapter } from '../rating/field-adapter.js';
import { registerSelectFieldAdapter } from '../select/field-adapter.js';
import { registerSliderFieldAdapter } from '../slider/field-adapter.js';
import { registerTagPickerFieldAdapter } from '../tag-picker/field-adapter.js';
import { registerTimeboxFieldAdapter } from '../timebox/field-adapter.js';
import { registerToggleFieldAdapter } from '../toggle/field-adapter.js';
import { registerValueListFieldAdapter } from '../value-list/field-adapter.js';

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
