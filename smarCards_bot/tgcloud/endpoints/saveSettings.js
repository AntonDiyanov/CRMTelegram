import { getSettingsInternal, updateSettings } from "../lib/owners.js";
import {
  normalizeLanguage,
  normalizeTimezone,
  normalizeQuietEnabled,
  normalizeQuietTime,
  validationError,
} from "../lib/validation.js";

const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

export default async function (input, ctx) {
  const ownerTgId = ctx.initData.user.id;
  const req = input || {};
  const hasLanguage = hasOwn(req, "language");
  const hasTimezone = hasOwn(req, "timezone");
  const hasQuietEnabled = hasOwn(req, "quietEnabled");
  const hasQuietStart = hasOwn(req, "quietStart");
  const hasQuietEnd = hasOwn(req, "quietEnd");

  if (
    !hasLanguage &&
    !hasTimezone &&
    !hasQuietEnabled &&
    !hasQuietStart &&
    !hasQuietEnd
  ) {
    validationError("settings", "At least one setting is required");
  }

  const patch = {};
  if (hasLanguage) patch.language = normalizeLanguage(req.language);
  if (hasTimezone) patch.timezone = normalizeTimezone(req.timezone);
  if (hasQuietEnabled)
    patch.quietEnabled = normalizeQuietEnabled(req.quietEnabled);

  const current = await getSettingsInternal(ownerTgId);
  const nextStart = hasQuietStart
    ? normalizeQuietTime(req.quietStart, "quietStart")
    : current.quietStart;
  const nextEnd = hasQuietEnd
    ? normalizeQuietTime(req.quietEnd, "quietEnd")
    : current.quietEnd;

  if ((hasQuietStart || hasQuietEnd) && nextStart === nextEnd) {
    const field = hasQuietStart ? "quietStart" : "quietEnd";
    validationError(field, "quietStart and quietEnd must differ");
  }
  if (hasQuietStart) patch.quietStart = nextStart;
  if (hasQuietEnd) patch.quietEnd = nextEnd;

  const settings = await updateSettings(ownerTgId, patch);
  return { settings };
}
