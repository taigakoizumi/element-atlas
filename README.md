# Element Atlas

Explore all **118 chemical elements** directly inside Obsidian — completely offline. **Element Atlas** combines a color-coded 18-column periodic table with a live **temperature phase slider**, a pure-SVG **Bohr electron shell diagram**, a **molar mass calculator**, **inline note embeds**, one-tap **element study note generation**, and instant lookup across **5 languages**.

Completely **standalone** (zero external plugins, zero network requests), desktop & mobile friendly, and available in **English**, **Simplified Chinese (简体中文)**, **German (Deutsch)**, **Russian (Русский)**, and **Japanese (日本語)**.

![Element Atlas periodic table](docs/screenshot.png)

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
| `Element Atlas: Calculate molar mass` | Open the table focused directly on the chemical formula calculator |
| `Element Atlas: Look up selected element or formula` | Jump straight to the selected (or cursor) element or formula |

---

## Support development

Element Atlas is free and open source under the MIT License. If it makes chemistry notes more enjoyable, you can support ongoing maintenance here:

- [Buy Me a Coffee](https://buymeacoffee.com/taigakoizumi)

---

## 日本語概要

**Element Atlas** は、**全 118 元素（水素 H〜オガネソン Og）を完全オフラインで操作できるインタラクティブ元素周期表プラグイン**です（他プラグイン不要・モバイル対応・5 言語対応）。

- **4 つの色分けモード＋温度スライダー（0 K〜6000 K）**：分類・状態（固体／液体／気体）・電気陰性度・ブロック（`s / p / d / f`）を 1 タップで切り替え、温度を動かして状態変化をリアルタイムに確認できます。
- **ボーア電子殻図＆詳細インスペクター**：`Cr`・`Cu`・`Au` などの例外配置も含む電子配置（`[Ar] 3d¹⁰ 4s¹`）と SVG 電子殻図を表示し、**カードコピー／カーソル位置へ挿入／YAML フロントマター付き元素ノート生成**ができます。
- **モル質量計算機＆ノート埋め込み**：`C8H10N4O2`・`Fe2[SO4]3`・`CuSO4·5H2O` などのモル質量と質量パーセント組成を計算しながら周期表上に `×個数` をハイライト表示でき、`element-atlas` コードブロックで任意のノートにも埋め込めます。

---

## License

[MIT](LICENSE)
