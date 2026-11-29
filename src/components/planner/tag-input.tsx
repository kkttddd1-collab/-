"use client";

import { Plus, X } from "lucide-react";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/primitives";

/** Ввод произвольных значений (продуктов, аллергий) списком. */
export function TagInput({
  values,
  onChange,
  placeholder,
  tone = "default",
  id,
}: {
  values: string[];
  onChange: (v: string[]) => void;
  placeholder: string;
  tone?: "default" | "danger" | "primary";
  id: string;
}) {
  const [text, setText] = React.useState("");
  const add = () => {
    const parts = text
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length >= 2 && s.length <= 80);
    if (!parts.length) return;
    onChange(Array.from(new Set([...values, ...parts])).slice(0, 50));
    setText("");
  };
  const toneCls = tone === "danger" ? "bg-danger-soft text-danger" : tone === "primary" ? "bg-primary-soft text-primary" : "bg-muted";
  return (
    <div>
      <div className="flex gap-2">
        <Input
          id={id}
          value={text}
          placeholder={placeholder}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          maxLength={160}
        />
        <Button type="button" variant="outline" size="icon" onClick={add} aria-label="Добавить" disabled={text.trim().length < 2}>
          <Plus />
        </Button>
      </div>
      {values.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {values.map((v) => (
            <span key={v} className={`inline-flex items-center gap-1 rounded-full py-1 pl-3 pr-1 text-sm ${toneCls}`}>
              {v}
              <button
                type="button"
                className="grid size-5 place-items-center rounded-full hover:bg-black/10 cursor-pointer"
                aria-label={`Удалить «${v}»`}
                onClick={() => onChange(values.filter((x) => x !== v))}
              >
                <X className="size-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
