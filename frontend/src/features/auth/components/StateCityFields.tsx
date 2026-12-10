import { Controller, useWatch } from "react-hook-form";
import type { Control, FieldErrors, Path, PathValue, UseFormSetValue } from "react-hook-form";
import { AuthCombobox } from "./AuthCombobox";
import { INDIAN_STATES } from "../constants/indianStates";
import { citiesForState } from "../constants/indianCities";

interface LocationValues {
  state?: string;
  city?: string;
}

interface StateCityFieldsProps<T extends LocationValues> {
  control: Control<T>;
  setValue: UseFormSetValue<T>;
  errors: FieldErrors<T>;
}

/**
 * Searchable State + dependent City pair shared by Sign Up and Google onboarding. Renders as two grid cells,
 * so place it inside a grid. Choosing a different state clears the city; the city also accepts typed text for
 * places missing from the suggestions.
 */
export function StateCityFields<T extends LocationValues>({ control, setValue, errors }: StateCityFieldsProps<T>) {
  const stateName = "state" as Path<T>;
  const cityName = "city" as Path<T>;
  const selectedState = (useWatch({ control, name: stateName }) as string) ?? "";

  return (
    <>
      <Controller
        control={control}
        name={stateName}
        render={({ field }) => (
          <AuthCombobox
            ref={field.ref}
            name="state"
            label="State"
            placeholder="Search state"
            options={INDIAN_STATES}
            value={(field.value as string) ?? ""}
            onChange={(next) => {
              if (next !== field.value) {
                setValue(cityName, "" as PathValue<T, Path<T>>, { shouldValidate: Boolean(errors.city) });
              }
              field.onChange(next);
            }}
            onBlur={field.onBlur}
            error={errors.state?.message as string | undefined}
          />
        )}
      />
      <Controller
        control={control}
        name={cityName}
        render={({ field }) => (
          <AuthCombobox
            ref={field.ref}
            name="city"
            label="City"
            autoComplete="address-level2"
            placeholder={selectedState ? "Search or type your city" : "Select state first"}
            options={citiesForState(selectedState)}
            allowCustom
            disabled={!selectedState}
            value={(field.value as string) ?? ""}
            onChange={field.onChange}
            onBlur={field.onBlur}
            error={errors.city?.message as string | undefined}
          />
        )}
      />
    </>
  );
}
