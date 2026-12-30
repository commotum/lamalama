"use client";

import {
  cloneElement, useId, useLayoutEffect, useRef, useState, type ComponentPropsWithRef,
  type ReactElement, type ReactNode, type Ref,
} from "react";
import { enhanceSourceButtons } from "@/src/replica-kit/enhance-source-buttons";
import { Text } from "./elements";
import { ActionGroup, Button } from "./shell-controls";

export function Input({ type = "text", ...props }: ComponentPropsWithRef<"input">) {
  return <input {...props} type={type} data-ui="Input" />;
}

export function TextArea(props: ComponentPropsWithRef<"textarea">) {
  return <textarea {...props} data-ui="Text Area" />;
}

type QuestionProps = {
  label: string;
  active?: boolean;
  error?: string;
  ref?: Ref<HTMLDivElement>;
};

type Response = ReactElement<ComponentPropsWithRef<"input"> | ComponentPropsWithRef<"textarea">>;

export function Field({ label, active = true, error, children, ref }: QuestionProps & { children: Response }) {
  const key = useId();
  const id = children.props.id ?? key;
  const feedback = error ? id + "-error" : undefined;
  const describedBy = [children.props["aria-describedby"], feedback].filter(Boolean).join(" ") || undefined;
  return (
    <div data-ui="Field" className={`replica-brief__field ${active ? "is-active" : ""}`} ref={ref}>
      <Text as="label" className="replica-brief__label" htmlFor={id}>{label}</Text>
      {cloneElement(children, { id, "aria-invalid": error ? true : children.props["aria-invalid"], "aria-describedby": describedBy })}
      {error && <Text as="small" id={feedback} role="alert">{error}</Text>}
    </div>
  );
}

export function Checkbox({ children, ...props }: Omit<ComponentPropsWithRef<"input">, "type">) {
  return (
    <label data-ui="Checkbox">
      <input {...props} type="checkbox" />
      <Text>{children}</Text>
    </label>
  );
}

export function CheckboxGroup({ label, active = true, error, children, ref }: QuestionProps & { children: ReactNode }) {
  const id = useId();
  return (
    <div data-ui="Checkbox Group" role="group" aria-labelledby={id} aria-describedby={error ? id + "-error" : undefined}
      className={`replica-brief__field ${active ? "is-active" : ""}`} ref={ref}>
      <Text className="replica-brief__label" id={id}>{label}</Text>
      <div className="replica-brief__choices">{children}</div>
      {error && <Text as="small" id={id + "-error"} role="alert">{error}</Text>}
    </div>
  );
}

type ProgressBarProps =
  | { label: string; value: number; max: number; className?: string }
  | ({ as: "div" } & ComponentPropsWithRef<"div">);

export function ProgressBar(props: ProgressBarProps) {
  // The scroll controller owns the fill for a captured panel.
  if ("as" in props) {
    const { as: Track, ...attrs } = props;
    return <Track {...attrs} data-ui="Progress Bar" />;
  }
  const { label, value, max, className = "replica-brief__progress" } = props;
  const current = Math.max(0, Math.min(value, max));
  return (
    <div data-ui="Progress Bar" className={className} role="progressbar" aria-label={label}
      aria-valuemin={0} aria-valuemax={max} aria-valuenow={current}>
      <i style={{ transform: `scaleX(${max > 0 ? current / max : 0})` }} />
    </div>
  );
}

export type FormStep = { name: string; label: string; optional?: boolean } & (
  | { type: "text" | "email" | "textarea"; placeholder?: string }
  | { type: "checkboxes"; options: string[] }
);

type Answers = Partial<Record<string, string | string[]>>;

export type FormPreviewState = {
  field?: { label: string; placeholder: string };
  data?: Answers;
  samples?: Answers;
  error?: string;
  step?: number;
  submitted?: boolean;
};

export type MultiStepFormProps = {
  steps: FormStep[];
  onCancel: () => void;
  onComplete?: (answers: Answers) => void;
  confirmation: ReactNode;
  requiredMessage?: string;
  choiceMessage?: string;
  preview?: FormPreviewState;
};

// Only the viewer supplies sample answers. Prefill through the next visible
// question, preserving any changes already made in the preview.
function sampleAnswers(steps: FormStep[], step: number, data: Answers, samples: Answers) {
  const next = { ...data };
  for (const { name } of steps.slice(0, step + 2)) {
    const value = next[name];
    const empty = Array.isArray(value) ? value.length === 0 : !value?.trim();
    if (empty && samples[name] !== undefined) next[name] = samples[name];
  }
  return next;
}

export function MultiStepForm({
  steps, onCancel, onComplete, confirmation, preview,
  requiredMessage = "This field is required", choiceMessage = "Select at least one option",
}: MultiStepFormProps) {
  if (!steps.length) throw new Error("Multi-step Form needs at least one question");
  const [step, setStep] = useState(() => Math.min(steps.length - 1, Math.max(0, preview?.step ?? 0)));
  const [data, setData] = useState<Answers>(() => ({ ...preview?.data }));
  const [error, setError] = useState(preview?.error ?? "");
  const [submitted, setSubmitted] = useState(preview?.submitted ?? false);
  const rootRef = useRef<HTMLDivElement | HTMLFormElement>(null);
  const fields = useRef<Array<HTMLDivElement | null>>([]);
  const last = step === steps.length - 1;
  const question = steps[step];

  useLayoutEffect(() => {
    if (rootRef.current) return enhanceSourceButtons(rootRef.current);
  }, [step, submitted]);

  const moveTo = (next: number) => {
    setStep(next);
    setError("");
    window.setTimeout(() => fields.current[next]?.scrollIntoView({ behavior: "smooth", block: "center" }), 40);
  };

  const advance = () => {
    if (preview?.field) return;
    const answers = preview?.samples ? sampleAnswers(steps, step, data, preview.samples) : data;
    const value = answers[question.name];
    const valid = question.type === "checkboxes"
      ? Array.isArray(value) && value.length > 0
      : typeof value === "string" && (question.type === "email" ? /^\S+@\S+\.\S+$/.test(value) : !!value.trim());
    if (!question.optional && !valid) {
      setError(question.type === "checkboxes" ? choiceMessage : requiredMessage);
      return;
    }
    setData(answers);
    if (last) {
      if (!preview) onComplete?.(answers);
      setSubmitted(true);
    } else {
      moveTo(step + 1);
    }
  };

  if (submitted) {
    return (
      <div data-ui="Multi-step Form" className="replica-brief replica-brief--message" ref={(node) => { rootRef.current = node; }}>
        <div className="replica-brief__status is-success" />
        <div role="status">{confirmation}</div>
        <ActionGroup className="replica-brief__buttons">
          <Button variant="filled" onClick={onCancel}>Close</Button>
        </ActionGroup>
      </div>
    );
  }

  return (
    <form data-ui="Multi-step Form" className="replica-brief" autoComplete={preview?.samples ? "off" : undefined}
      onSubmit={(event) => { event.preventDefault(); advance(); }}
      ref={(node) => { rootRef.current = node; }}>
      <ProgressBar label={preview?.field?.label ?? question.label} value={step + 1} max={steps.length} />
      <div className="replica-brief__fields" onFocus={preview?.samples ? (event) => {
        const index = fields.current.findIndex((node) => node?.contains(event.target));
        if (index !== -1 && index !== step) moveTo(index);
      } : undefined}>
        {steps.map((item, index) => {
          const active = index === step;
          const sample = active ? preview?.field : undefined;
          const { name } = item;
          const value = data[name];
          const update = (answer: string | string[]) => setData((current) => ({ ...current, [name]: answer }));
          const common = {
            active, label: sample?.label ?? item.label, error: active ? error : undefined,
            ref: (node: HTMLDivElement | null) => { fields.current[index] = node; },
          };
          if (item.type === "checkboxes") {
            const selected = Array.isArray(value) ? value : [];
            return (
              <CheckboxGroup key={name} {...common}>
                {item.options.map((option) => (
                  <Checkbox key={option} name={name} value={option} checked={selected.includes(option)}
                    onChange={(event) => update(event.target.checked
                      ? [...selected, option] : selected.filter((entry) => entry !== option))}>
                    {option}
                  </Checkbox>
                ))}
              </CheckboxGroup>
            );
          }
          const response = {
            name, value: typeof value === "string" ? value : "", placeholder: sample?.placeholder ?? item.placeholder,
            onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => update(event.target.value),
          };
          return (
            <Field key={name} {...common}>
              {item.type === "textarea" ? <TextArea {...response} /> : <Input {...response} type={item.type} />}
            </Field>
          );
        })}
      </div>
      <ActionGroup className="replica-brief__buttons">
        <Button variant="outlined" key={step === 0 ? "cancel" : "back"}
          onClick={step === 0 ? onCancel : () => moveTo(step - 1)}>{step === 0 ? "Cancel" : "Back"}</Button>
        <Button variant="filled" key={last ? "submit" : "next"} type="submit">{last ? "Submit" : "Next"}</Button>
      </ActionGroup>
    </form>
  );
}

// Content for the project brief. The menu and its standalone examples use
// precisely the same questions, controls, ordering and validation rules.
export function projectBrief(dutch: boolean): Pick<MultiStepFormProps, "steps" | "confirmation" | "requiredMessage" | "choiceMessage"> {
  return {
    steps: [
      { name: "projectTypes", label: dutch ? "Wat voor project?" : "What kind of project?", type: "checkboxes",
        options: ["Website", "Branding", "E-commerce", "Marketing"] },
      { name: "name", label: dutch ? "Wat is je naam?" : "What's your name?", type: "text", placeholder: "Jane Doe" },
      { name: "email", label: dutch ? "Je e-mailadres" : "Your email", type: "email", placeholder: "you@company.com" },
      { name: "company", label: dutch ? "Hoe heet je bedrijf? (optioneel)" : "What is your company's name? (optional)",
        type: "text", optional: true, placeholder: "Acme Inc." },
      { name: "message", label: dutch ? "Wat moeten we weten?" : "What should we know?", type: "textarea",
        placeholder: "Goals, timeline, budget - whatever you've got" },
    ],
    requiredMessage: dutch ? "Dit veld is verplicht" : undefined,
    choiceMessage: dutch ? "Dit veld is verplicht" : undefined,
    confirmation: <>
      <Text as="p">{dutch ? "Je hebt onze dag gemaakt." : "You just made our day."}</Text>
      <Text as="p">{dutch ? "We nemen snel contact op." : "Now let’s see what we can make together. We’ll be in touch."}</Text>
    </>,
  };
}
