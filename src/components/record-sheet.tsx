import type { ReactNode } from "react";
import { Tabs } from "@base-ui/react/tabs";
import { Button } from "@/components/ui/button";

type RecordSection = { value: string; label: string; content: ReactNode };

export function RecordSheet({
  label,
  sections,
  attachment,
  priority,
  children,
  footer,
}: {
  label: string;
  sections: RecordSection[];
  attachment?: ReactNode;
  priority?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <section className="record-sheet" aria-label={label}>
      <h2 className="sr-only">{label}</h2>
      {priority && <div className="record-priority">{priority}</div>}
      <Tabs.Root defaultValue={sections[0]?.value}>
        <Tabs.List className="record-tabs" aria-label={label} activateOnFocus>
          {sections.map((section) => (
            <Tabs.Tab
              key={section.value}
              value={section.value}
              data-record-section={section.value}
              className="record-tab"
              render={<Button variant="ghost" />}
            >
              {section.label}
            </Tabs.Tab>
          ))}
        </Tabs.List>
        {attachment && <div className="record-attachment">{attachment}</div>}
        {sections.map((section) => (
          <Tabs.Panel key={section.value} value={section.value} className="record-reading">
            {section.content}
          </Tabs.Panel>
        ))}
      </Tabs.Root>
      {children && <div className="record-section">{children}</div>}
      {footer && <footer className="record-footer">{footer}</footer>}
    </section>
  );
}
