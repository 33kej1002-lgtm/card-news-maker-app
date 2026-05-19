import { ChangeEvent, useEffect, useMemo, useState } from "react";
import JSZip from "jszip";
import { CARD_HEIGHT, CARD_WIDTH, CardKind, renderCardToBlob, renderCardToDataUrl } from "./lib/renderCard";

type SaveFilePickerWindow = Window & {
  showSaveFilePicker?: (options: {
    suggestedName?: string;
    types?: Array<{
      description: string;
      accept: Record<string, string[]>;
    }>;
  }) => Promise<{
    createWritable: () => Promise<{
      write: (data: Blob) => Promise<void>;
      close: () => Promise<void>;
    }>;
  }>;
};

type BodyCard = {
  id: string;
  title: string;
  body: string;
};

type Page = {
  id: string;
  label: string;
  kind: CardKind;
  title: string;
  subtitle?: string;
  body?: string;
};

type PreviewCard = {
  id: string;
  label: string;
  imageUrl: string;
};

const sampleCards: BodyCard[] = [
  {
    id: crypto.randomUUID(),
    title: "1. 책을 공부처럼만 시킵니다",
    body: "독서를 점수와 연결하기 시작하면\n아이는 책을 부담으로 느끼게 됩니다.\n\n재미보다 성과만 강조하면\n책 읽는 즐거움이 사라질 수 있어요.",
  },
  {
    id: crypto.randomUUID(),
    title: "2. 자꾸 책 읽으라고 잔소리합니다",
    body: "계속 “책 좀 읽어”라고 말하면\n독서는 해야 하는 일이 되어버립니다.\n\n강요가 많아질수록\n아이 마음은 점점 멀어질 수 있어요.",
  },
];

function App() {
  const [brand, setBrand] = useState("@BOOKMAUM");
  const [coverTitle, setCoverTitle] = useState("아이 독서습관\n망치는 부모의 행동");
  const [coverSubtitle, setCoverSubtitle] = useState("아이는 책보다 부모의 태도를 먼저 봅니다");
  const [cards, setCards] = useState<BodyCard[]>(sampleCards);
  const [finalText, setFinalText] = useState(
    "아이의 독서습관은\n하루아침에 만들어지지 않습니다.\n\n무엇을 읽게 할까보다\n어떤 분위기를 만들어줄지가 더 중요합니다.\n\n책을 좋아하는 부모의 모습,\n편안한 환경, 즐거운 경험이\n먼저 필요하죠.\n\n독서는 억지로 시키는 것이 아니라\n자연스럽게 스며드는 것입니다.\n\n결국 아이는 부모의 말보다\n삶의 태도를 따라갑니다 📚",
  );
  const [imageFileName, setImageFileName] = useState("");
  const [imageElement, setImageElement] = useState<HTMLImageElement | null>(null);
  const [previews, setPreviews] = useState<PreviewCard[]>([]);
  const [isRendering, setIsRendering] = useState(false);
  const [message, setMessage] = useState("사진을 올리면 미리보기가 나타납니다.");

  const allPages = useMemo<Page[]>(
    () => [
      {
        id: "cover",
        label: "1페이지",
        kind: "cover",
        title: coverTitle,
        subtitle: coverSubtitle,
      },
      ...cards.map((card, index) => ({
        id: card.id,
        label: `${index + 2}페이지`,
        kind: "body" as const,
        title: card.title,
        body: card.body,
      })),
      {
        id: "final",
        label: `${cards.length + 2}페이지`,
        kind: "final",
        title: "",
        body: finalText,
      },
    ],
    [cards, coverSubtitle, coverTitle, finalText],
  );

  useEffect(() => {
    if (!imageElement) {
      setPreviews([]);
      return;
    }

    let cancelled = false;
    setIsRendering(true);

    const nextPreviews = allPages.map((page) => {
      const imageUrl = renderCardToDataUrl({
        image: imageElement,
        kind: page.kind,
        brand,
        title: page.title,
        subtitle: page.subtitle,
        body: page.body,
      });

      return {
        id: page.id,
        label: page.label,
        imageUrl,
      };
    });

    if (!cancelled) {
      setPreviews(nextPreviews);
      setMessage(`${nextPreviews.length}장의 카드뉴스가 준비되었습니다.`);
      setIsRendering(false);
    }

    return () => {
      cancelled = true;
    };
  }, [allPages, brand, imageElement]);

  function handleImageUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        setImageElement(image);
        setImageFileName(file.name);
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  function updateCard(id: string, patch: Partial<BodyCard>) {
    setCards((currentCards) =>
      currentCards.map((card) => (card.id === id ? { ...card, ...patch } : card)),
    );
  }

  function addCard() {
    setCards((currentCards) => [
      ...currentCards,
      {
        id: crypto.randomUUID(),
        title: `${currentCards.length + 1}. 새 카드 제목`,
        body: "여기에 본문을 입력하세요.",
      },
    ]);
  }

  function removeCard(id: string) {
    setCards((currentCards) => currentCards.filter((card) => card.id !== id));
  }

  async function downloadZip() {
    if (!imageElement) {
      setMessage("먼저 사진을 업로드해 주세요.");
      return;
    }

    setIsRendering(true);
    setMessage("PNG 파일을 만들고 있습니다...");

    try {
      const zip = new JSZip();

      for (const [index, page] of allPages.entries()) {
        const blob = await renderCardToBlob({
          image: imageElement,
          kind: page.kind,
          brand,
          title: page.title,
          subtitle: page.subtitle,
          body: page.body,
        });
        zip.file(`card-${String(index + 1).padStart(2, "0")}.png`, blob);
      }

      const zipBlob = await zip.generateAsync({ type: "blob" });
      await saveZipBlob(zipBlob);
      setMessage("ZIP 다운로드가 완료되었습니다.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "다운로드 중 문제가 생겼습니다.");
    } finally {
      setIsRendering(false);
    }
  }

  return (
    <main className="app-shell">
      <section className="workspace">
        <aside className="editor-panel">
          <div className="panel-heading">
            <p className="eyebrow">Instagram card news</p>
            <h1>카드뉴스 제작기</h1>
          </div>

          <label className="upload-box">
            <input type="file" accept="image/*" onChange={handleImageUpload} />
            <span>{imageFileName || "사진 1장 업로드"}</span>
          </label>

          <label className="field">
            <span>브랜드 / 계정명</span>
            <input value={brand} onChange={(event) => setBrand(event.target.value)} />
          </label>

          <div className="section-title">1페이지</div>
          <label className="field">
            <span>부제</span>
            <input
              value={coverSubtitle}
              onChange={(event) => setCoverSubtitle(event.target.value)}
            />
          </label>
          <label className="field">
            <span>제목</span>
            <textarea
              value={coverTitle}
              onChange={(event) => setCoverTitle(event.target.value)}
              rows={3}
            />
          </label>

          <div className="section-row">
            <div className="section-title">본문 페이지</div>
            <button type="button" className="ghost-button" onClick={addCard}>
              페이지 추가
            </button>
          </div>

          <div className="card-list">
            {cards.map((card, index) => (
              <div className="page-editor" key={card.id}>
                <div className="page-editor-header">
                  <strong>{index + 2}페이지</strong>
                  {cards.length > 1 && (
                    <button type="button" onClick={() => removeCard(card.id)}>
                      삭제
                    </button>
                  )}
                </div>
                <label className="field">
                  <span>제목</span>
                  <input
                    value={card.title}
                    onChange={(event) => updateCard(card.id, { title: event.target.value })}
                  />
                </label>
                <label className="field">
                  <span>본문</span>
                  <textarea
                    value={card.body}
                    onChange={(event) => updateCard(card.id, { body: event.target.value })}
                    rows={6}
                  />
                </label>
              </div>
            ))}
          </div>

          <div className="section-title">마지막 페이지</div>
          <label className="field">
            <span>가운데 정렬 문구</span>
            <textarea
              value={finalText}
              onChange={(event) => setFinalText(event.target.value)}
              rows={10}
            />
          </label>

          <button className="download-button" type="button" onClick={downloadZip}>
            PNG ZIP 다운로드
          </button>
          <p className="status">{isRendering ? "처리 중..." : message}</p>
        </aside>

        <section className="preview-panel">
          <div className="preview-toolbar">
            <div>
              <p className="eyebrow">Preview</p>
              <h2>
                {CARD_WIDTH} x {CARD_HEIGHT}
              </h2>
            </div>
            <span>{previews.length || allPages.length} pages</span>
          </div>

          {previews.length > 0 ? (
            <div className="preview-grid">
              {previews.map((preview) => (
                <article className="preview-card" key={preview.id}>
                  <img src={preview.imageUrl} alt={`${preview.label} 미리보기`} />
                  <span>{preview.label}</span>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-preview">
              <div className="empty-frame" />
              <p>사진을 올리면 카드뉴스 미리보기가 여기에 표시됩니다.</p>
            </div>
          )}
        </section>
      </section>
    </main>
  );
}

async function saveZipBlob(zipBlob: Blob) {
  const pickerWindow = window as SaveFilePickerWindow;

  if (pickerWindow.showSaveFilePicker) {
    const fileHandle = await pickerWindow.showSaveFilePicker({
      suggestedName: "card-news.zip",
      types: [
        {
          description: "ZIP archive",
          accept: {
            "application/zip": [".zip"],
          },
        },
      ],
    });
    const writable = await fileHandle.createWritable();
    await writable.write(zipBlob);
    await writable.close();
    return;
  }

  const url = URL.createObjectURL(zipBlob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "card-news.zip";
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

export default App;
