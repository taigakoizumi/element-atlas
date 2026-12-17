# Element Atlas

Explore all **118 chemical elements** directly inside Obsidian — completely offline. **Element Atlas** combines a color-coded 18-column periodic table with a live **temperature phase slider**, a pure-SVG **Bohr electron shell diagram**, a **molar mass calculator**, an interactive **5-question symbol practice quiz with Bohr-diagram review**, **inline note embeds**, one-tap **element study note generation**, and instant lookup across **5 languages**.

Completely **standalone** (zero external plugins, zero network requests), desktop & mobile friendly, and available in **English**, **Simplified Chinese (简体中文)**, **German (Deutsch)**, **Russian (Русский)**, and **Japanese (日本語)**.

![Element Atlas periodic table](docs/screenshot.png)

---

## Symbol practice & instant review

Look up an element, then test your recall right inside the periodic table:

![Element Atlas 4-choice symbol practice quiz with side-by-side Bohr diagram feedback](docs/quiz.png)

- **Quick 5-question sessions**: Click **Practice** in the toolbar (or run **`Element Atlas: Practice element symbols`**) and choose **Atomic numbers 1–20** (default, 5 questions) or **All 118 elements**.
- **Distraction-free recall**: The periodic table is hidden while you answer so answers stay out of sight. Each round asks unique elements with 4 distinct, freshly shuffled symbol choices graded by atomic number.
- **Visual Bohr-diagram explanations**: Feedback uses both icons and text. If you miss a question (for example choosing `N` for Sodium), Element Atlas explains both elements with their atomic numbers (`N` #7 Nitrogen vs `Na` #11 Sodium) and places their **Bohr electron shell diagrams** side by side.
- **Retry missed elements only**: Your **Initial round** score stays separate from **Retry** results. Missed elements can be retried with fresh distractors drawn from your original range; perfect `5 / 5` rounds never prompt for an unnecessary retry.
- **Review on your terms**: Jump from any result directly to the full **element inspector** (**View details**), or create/open an **Element note** only when you explicitly click it. Scores stay strictly in-memory for the current session (leaving mid-quiz prompts before discarding, with zero network calls or automatic note creation).
- **Keyboard & mobile friendly**: Use keys `1`–`4` to answer, `Enter` to advance, and `Esc` to exit on desktop, or large tap targets on mobile across all 5 languages in both light and dark themes.

---

## Features

- **Full 118-element periodic table (`H` – `Og`)**: Opens as a spacious full workspace tab or a quick popup modal, with responsive horizontal scrolling on smaller screens and mobile.
- **Four interactive color modes**:
  - **Category**: All 10 chemical element families with clickable highlight chips and interactive `57–71` / `89–103` markers.
  - **Phase (0 K – 6000 K)**: Drag the live temperature slider (or tap presets `0 K`, `77 K`, `298 K`, `1000 K`, `3000 K`, `5778 K`) to watch elements switch between **Solid**, **Liquid**, and **Gas** in real time.
  - **Electronegativity**: Continuous Pauling-scale heatmap from `0.7` to `4.0`.
  - **Block**: Highlights quantum orbital blocks (`s`, `p`, `d`, `f`).
- **Rich element inspector & Bohr diagram**: Displays a crisp vector electron-shell diagram (`K`–`Q`), atomic mass, state at the selected temperature, melting/boiling points (`°C` / `K` / `°F`), Pauling electronegativity, discovery year, shell counts, and shorthand ground-state electron configuration (including real exceptions such as `Cr`, `Cu`, `Pd`, `Ag`, `Pt`, `Au`, and `Lr`).
- **Built-in molar mass calculator**: Enter formulas such as `H2O`, `C8H10N4O2`, `Fe2[SO4]3`, or hydrates like `CuSO4·5H2O` to calculate exact molar mass (`g/mol`), see a stacked mass-percentage bar, copy the breakdown, and highlight constituent elements with `×N` badges right on the table.
- **Cross-language instant search**: Search by atomic number (`79`), symbol (`Au`), or localized name in any of the 5 supported languages (`Gold`, `金`, `Золото`, `水銀`, `Eisen`, etc.).
- **Obsidian-native workflows**:
  - **Copy card** / **Insert**: Output a localized Markdown callout table directly at your cursor (copies to clipboard when no editor is active).
  - **Element note**: Create or open a clean Markdown note (default `Elements/29 - Cu (Copper).md`) complete with structured YAML frontmatter ready for Properties and Bases.
  - **Embed inside any note** via an `element-atlas` fenced code block.

---

## Embedding in notes

Drop an `element-atlas` code block into any Markdown note:

````markdown
```element-atlas
formula: C8H10N4O2
selected: C
```
````

Supported optional keys:

| Key | Example | Description |
| :--- | :--- | :--- |
| `mode` | `category` / `phase` / `electronegativity` / `block` | Initial color encoding |
| `temp` | `298K`, `100C`, `212F` | Temperature used for state display (`0–6000 K`) |
| `selected` | `Cu`, `29`, `Copper`, `銅` | Initially selected element in the compact readout bar |
| `highlight` | `C, H, O, N` | Comma- or space-separated elements to spotlight |
| `formula` | `CuSO4·5H2O` | Calculate molar mass and highlight matching elements |

---

## Commands

| Command | Action |
| :--- | :--- |
| `Element Atlas: Open periodic table tab` | Open the interactive periodic table in a workspace tab |
| `Element Atlas: Open periodic table popup` | Open the periodic table in a quick modal window |
| `Element Atlas: Practice element symbols` | Start the 5-question element symbol quiz and review flow |
| `Element Atlas: Calculate molar mass` | Open the table focused directly on the chemical formula calculator |
| `Element Atlas: Look up selected element or formula` | Jump straight to the selected (or cursor) element or formula |

---

## What's new in 1.1.0

- Added **Symbol practice** (`Practice` button in the toolbar and `Element Atlas: Practice element symbols` command) with **Atomic numbers 1–20** (default, 5 questions) and **All 118 elements** scopes.
- Added side-by-side **Bohr electron shell diagram** comparisons and atomic-number explanations when reviewing incorrect answers.
- Added missed-only **Retry** rounds separated cleanly from the **Initial round** score, direct **View details** jump to the inspector, explicit **Element note** creation, discard confirmation on mid-quiz exit, full keyboard shortcuts (`1`–`4`, `Enter`, `Esc`), and 5-language / light & dark / mobile support.

---

## Support development

Element Atlas is free and open source under the MIT License. If it makes chemistry notes more enjoyable, you can support ongoing maintenance here:

- [Buy Me a Coffee](https://buymeacoffee.com/taigakoizumi)

---

## 日本語概要

**Element Atlas** は、**全 118 元素（水素 H〜オガネソン Og）を完全オフラインで操作・復習できるインタラクティブ元素周期表プラグイン**です（他プラグイン不要・モバイル対応・5 言語対応）。

- **元素記号の4択クイズ＆その場復習（v1.1.0 新機能）**：周期表の **「練習」** ボタンまたはコマンド **`Element Atlas: 元素記号クイズを練習する`** から「原子番号 1〜20（初期設定・5問）」または「全 118 元素」を選択して練習できます。回答前は周期表を非表示にし、誤答時は選んだ元素と正解の元素（原子番号・電子殻図）を並べて比較表示します。間違えた元素だけを再挑戦でき、初回成績と再挑戦の結果を分けて表示したうえで、詳細画面への移動や任意の元素ノート作成へつなげられます（セッション内完結・外部通信なし・自動ノート作成なし）。
- **4 つの色分けモード＋温度スライダー（0 K〜6000 K）**：分類・状態（固体／液体／気体）・電気陰性度・ブロック（`s / p / d / f`）を 1 タップで切り替え、温度を動かして状態変化をリアルタイムに確認できます。
- **ボーア電子殻図＆詳細インスペクター**：`Cr`・`Cu`・`Au` などの例外配置も含む電子配置（`[Ar] 3d¹⁰ 4s¹`）と SVG 電子殻図を表示し、**カードコピー／カーソル位置へ挿入／YAML フロントマター付き元素ノート生成**ができます。
- **モル質量計算機＆ノート埋め込み**：`C8H10N4O2`・`Fe2[SO4]3`・`CuSO4·5H2O` などのモル質量と質量パーセント組成を計算しながら周期表上に `×個数` をハイライト表示でき、`element-atlas` コードブロックで任意のノートにも埋め込めます。

---

## Development

Run `node --test tests/element-atlas.test.cjs` from the repository root. The tests use only the Node.js standard library.

## License

[MIT](LICENSE)
