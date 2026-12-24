"use client";

import { useMemo, useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  citizenshipOptions,
  filterCitizenshipOptions,
} from "@/lib/citizenship-options";
import { cn } from "@/lib/utils";
import { OTHER_CITIZENSHIP } from "../types";

interface CitizenshipPickerProps {
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  id: string;
  value: string;
  onValueChange: (value: string) => void;
}

export function CitizenshipPicker({
  id,
  value,
  onValueChange,
  ...feedback
}: CitizenshipPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const filteredOptions = useMemo(() => {
    return filterCitizenshipOptions(query);
  }, [query]);
  const selectedOption = citizenshipOptions.find(
    (option) => option.value === value,
  );
  const selectedLabel =
    value === OTHER_CITIZENSHIP
      ? "Other"
      : (selectedOption?.label ?? value);

  function choose(option: string) {
    onValueChange(option);
    setQuery("");
    setOpen(false);
  }

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) setQuery("");
      }}
    >
      <PopoverTrigger asChild>
        <Button
          {...feedback}
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-required="true"
          aria-expanded={open}
          aria-controls={`${id}-options`}
          className="min-h-11 w-full justify-between font-normal uppercase md:min-h-10"
        >
          <span className={cn("truncate", !value && "text-muted-foreground dark:text-foreground")}>
            {selectedLabel || "Select citizenship"}
          </span>
          <ChevronsUpDown aria-hidden="true" className="ml-2 size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[var(--radix-popover-trigger-width)] p-2"
      >
        <Input
          id={`${id}-search`}
          autoComplete="off"
          aria-label="Search citizenship options"
          placeholder="Search countries..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              document
                .getElementById(`${id}-options`)
                ?.querySelector<HTMLButtonElement>("button")
                ?.focus();
            }
            if (event.key === "Enter" && filteredOptions.length === 0) {
              event.preventDefault();
              choose(OTHER_CITIZENSHIP);
            }
          }}
        />
        <div
          id={`${id}-options`}
          role="listbox"
          aria-label="Citizenship options"
          onKeyDown={(event) => {
            const options = event.currentTarget.querySelectorAll<HTMLButtonElement>(
              '[role="option"]',
            );
            const index = Array.from(options).findIndex((option) => option === event.target);
            if (index < 0) return;
            switch (event.key) {
              case "ArrowDown":
                options[index + 1]?.focus();
                break;
              case "ArrowUp":
                (options[index - 1] ?? document.getElementById(`${id}-search`))?.focus();
                break;
              case "Home":
                options[0]?.focus();
                break;
              case "End":
                options[options.length - 1]?.focus();
                break;
              default:
                return;
            }
            event.preventDefault();
          }}
          className="mt-2 max-h-60 overflow-y-auto"
        >
          {filteredOptions.map((option, index) => (
            <button
              key={option.value}
              type="button"
              role="option"
              tabIndex={index === 0 ? 0 : -1}
              aria-selected={option.value === value}
              className="flex min-h-11 w-full items-center gap-2 rounded-md px-2 text-left text-sm hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
              onClick={() => choose(option.value)}
            >
              <Check
                aria-hidden="true"
                className={cn(
                  "size-4 shrink-0",
                  option.value === value ? "opacity-100" : "opacity-0",
                )}
              />
              <span>{option.label}</span>
            </button>
          ))}
          {filteredOptions.length === 0 && (
            <p className="px-2 py-3 text-sm text-muted-foreground">
              No matching countries. Choose Other to enter your citizenship.
            </p>
          )}
          <button
            type="button"
            role="option"
            tabIndex={filteredOptions.length === 0 ? 0 : -1}
            aria-selected={value === OTHER_CITIZENSHIP}
            className="flex min-h-11 w-full items-center gap-2 rounded-md px-2 text-left text-sm hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
            onClick={() => choose(OTHER_CITIZENSHIP)}
          >
            <Check
              aria-hidden="true"
              className={cn(
                "size-4 shrink-0",
                value === OTHER_CITIZENSHIP ? "opacity-100" : "opacity-0",
              )}
            />
            <span>Other</span>
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
