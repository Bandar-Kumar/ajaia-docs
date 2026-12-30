import { useId, useRef, useState, type MouseEvent } from "react";
import { api, errorMessage } from "./api";
import { Icon } from "./ui";

interface Props {
  documentId: number;
  title: string;
  /** Saves pending edits. Resolves to false if they couldn't be saved. */
  beforeDownload: () => Promise<boolean>;
}

export function DownloadMenu({ documentId, title, beforeDownload }: Props) {
  const menuId = useId();
  const menu = useRef<HTMLDivElement>(null);
  const [error, setError] = useState("");

  function place(event: MouseEvent<HTMLButtonElement>) {
    const button = event.currentTarget.getBoundingClientRect();
    menu.current!.style.top = `${button.bottom + 6}px`;
    menu.current!.style.right = `${document.documentElement.clientWidth - button.right}px`;
    setError("");
  }

  async function downloadMarkdown() {
    setError("");
    try {
      // The server converts the saved copy, so save the latest edits first.
      if (!(await beforeDownload())) {
        setError("Your latest changes aren't saved yet, so the download would miss them.");
        return;
      }
      const url = URL.createObjectURL(await api.exportMarkdown(documentId));
      const link = document.createElement("a");
      link.href = url;
      link.download = `${title.replace(/[\\/:*?"<>|]/g, "-")}.md`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      menu.current?.hidePopover();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  function printToPdf() {
    menu.current?.hidePopover();
    // Browsers suggest the page title as the PDF's file name.
    const pageTitle = document.title;
    document.title = title;
    window.print(); // returns once the print dialog closes
    document.title = pageTitle;
  }

  return (
    <>
      <button
        className="quiet icon-button"
        popoverTarget={menuId}
        aria-label="Download"
        title="Download"
        onClick={place}
      >
        <Icon name="download" />
      </button>
      <div id={menuId} ref={menu} popover="auto" className="download-menu">
        <button onClick={() => void downloadMarkdown()}>
          Markdown <span className="muted">Downloads a .md file</span>
        </button>
        <button onClick={printToPdf}>
          PDF <span className="muted">Choose “Save as PDF” when printing</span>
        </button>
        {error && <p className="error" role="alert">{error}</p>}
      </div>
    </>
  );
}
