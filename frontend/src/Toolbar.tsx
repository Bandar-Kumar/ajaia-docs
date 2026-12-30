import { useEditorState, type Editor } from "@tiptap/react";
import type { ReactNode } from "react";
import { Icon } from "./ui";

type Level = 1 | 2 | 3;

export function Toolbar({ editor }: { editor: Editor }) {
  // Re-renders the toolbar only when one of these values changes.
  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      block: ([1, 2, 3] as Level[]).find((level) => editor.isActive("heading", { level })) ?? 0,
      bold: editor.isActive("bold"),
      italic: editor.isActive("italic"),
      underline: editor.isActive("underline"),
      bulletList: editor.isActive("bulletList"),
      orderedList: editor.isActive("orderedList"),
      canUndo: editor.can().undo(),
      canRedo: editor.can().redo(),
    }),
  });

  const chain = () => editor.chain().focus();

  function setBlock(value: number) {
    if (value === 0) chain().setParagraph().run();
    else chain().setHeading({ level: value as Level }).run();
  }

  return (
    <div className="toolbar" role="toolbar" aria-label="Formatting">
      <Button label="Undo" keys="Ctrl+Z" disabled={!state.canUndo} onClick={() => chain().undo().run()}><Icon name="undo" /></Button>
      <Button label="Redo" keys="Ctrl+Y" disabled={!state.canRedo} onClick={() => chain().redo().run()}><Icon name="redo" /></Button>
      <span className="divider" />
      <select
        aria-label="Text style"
        value={state.block}
        onChange={(event) => setBlock(Number(event.target.value))}
      >
        <option value={0}>Normal text</option>
        <option value={1}>Heading 1</option>
        <option value={2}>Heading 2</option>
        <option value={3}>Heading 3</option>
      </select>
      <span className="divider" />
      <Button label="Bold" keys="Ctrl+B" active={state.bold} onClick={() => chain().toggleBold().run()}>
        <b>B</b>
      </Button>
      <Button label="Italic" keys="Ctrl+I" active={state.italic} onClick={() => chain().toggleItalic().run()}>
        <i>I</i>
      </Button>
      <Button label="Underline" keys="Ctrl+U" active={state.underline} onClick={() => chain().toggleUnderline().run()}>
        <u>U</u>
      </Button>
      <span className="divider" />
      <Button label="Bulleted list" keys="Ctrl+Shift+8" active={state.bulletList} onClick={() => chain().toggleBulletList().run()}>
        <Icon name="bullets" />
      </Button>
      <Button label="Numbered list" keys="Ctrl+Shift+7" active={state.orderedList} onClick={() => chain().toggleOrderedList().run()}>
        <Icon name="numbers" />
      </Button>
    </div>
  );
}

interface ButtonProps {
  label: string;
  keys: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}

function Button({ label, keys, active, disabled, onClick, children }: ButtonProps) {
  return (
    <button
      type="button"
      title={`${label} (${keys})`}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      // Keeps the text selection when the button is clicked.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
