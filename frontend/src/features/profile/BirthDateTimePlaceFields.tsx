import LocationPicker from "@/features/ratna/LocationPicker";
import type { PlaceResult } from "@/features/ratna/types";

export interface BirthDateTimePlaceFieldsProps {
  dob: string;
  onDobChange: (v: string) => void;
  time: string;
  onTimeChange: (v: string) => void;
  timeUnknown: boolean;
  onTimeUnknownChange: (unknown: boolean) => void;
  place: PlaceResult | null;
  onPlaceChange: (place: PlaceResult | null) => void;
  maxDate: string;
  disabled?: boolean;
  dobId?: string;
  timeId?: string;
  dobLabel?: React.ReactNode;
  timeLabel?: React.ReactNode;
  unknownLabel?: React.ReactNode;
  placeLabel?: React.ReactNode;
  placeHint?: React.ReactNode;
  inputClassName?: string;
  labelClassName?: string;
  dobDescribedBy?: string;
  dobRequired?: boolean;
  showUnknownToggle?: boolean;
  /** Messages for the fields. Each one is linked to its field and marks it as invalid. */
  errors?: { dob?: string; time?: string; place?: string };
}

const FieldError = ({ id, text }: { id: string; text?: string }) => (text ? <p id={id} className="mt-1 text-sm font-medium text-[#9B2C1D]">{text}</p> : null);

/**
 * Shared birth date, birth time (with optional unknown-time checkbox) and birthplace picker
 * used across Profile & Settings and reading forms so validation and place selection behave identically.
 */
export default function BirthDateTimePlaceFields({
  dob,
  onDobChange,
  time,
  onTimeChange,
  timeUnknown,
  onTimeUnknownChange,
  place,
  onPlaceChange,
  maxDate,
  disabled = false,
  dobId = "birth-dob",
  timeId = "birth-time",
  dobLabel = "Date of birth",
  timeLabel = "Exact birth time",
  unknownLabel = "I don't know my exact birth time",
  placeLabel = "Birthplace",
  placeHint,
  inputClassName = "",
  labelClassName = "",
  dobDescribedBy,
  dobRequired = false,
  showUnknownToggle = true,
  errors = {},
}: BirthDateTimePlaceFieldsProps) {
  return (
    <>
      <div>
        <label htmlFor={dobId} className={labelClassName}>
          {dobLabel}
        </label>
        <input
          id={dobId}
          type="date"
          required={dobRequired}
          min="1900-01-01"
          max={maxDate}
          value={dob}
          disabled={disabled}
          onChange={(e) => onDobChange(e.target.value)}
          className={inputClassName}
          aria-describedby={errors.dob ? `${dobId}-error` : dobDescribedBy}
          aria-invalid={errors.dob ? true : undefined}
        />
        <FieldError id={`${dobId}-error`} text={errors.dob} />
      </div>

      <div>
        <label htmlFor={timeId} className={labelClassName}>
          {timeLabel}
        </label>
        <input
          id={timeId}
          type="time"
          value={timeUnknown ? "" : time}
          disabled={disabled || timeUnknown}
          onChange={(e) => onTimeChange(e.target.value)}
          className={inputClassName}
          aria-describedby={errors.time ? `${timeId}-error` : undefined}
          aria-invalid={errors.time ? true : undefined}
        />
        <FieldError id={`${timeId}-error`} text={errors.time} />
        {showUnknownToggle && (
          <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs text-[#4A3A2C]">
            <input
              type="checkbox"
              className="h-4 w-4 accent-[#592209]"
              checked={timeUnknown}
              disabled={disabled}
              onChange={(e) => onTimeUnknownChange(e.target.checked)}
            />
            {unknownLabel}
          </label>
        )}
      </div>

      <div>
        <span className={labelClassName}>{placeLabel}</span>
        <LocationPicker value={place} onSelect={onPlaceChange} disabled={disabled} error={errors.place} />
        {placeHint && <p className="mt-1.5 text-xs text-[#6E5D4E]">{placeHint}</p>}
      </div>
    </>
  );
}

