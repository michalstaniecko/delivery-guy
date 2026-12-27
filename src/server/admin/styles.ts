export const STYLES = `
  :root { --ink: #16222e; --paper: #f6f4ee; --yellow: #f2b705; --line: rgb(22 34 46 / 0.18); }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--paper); color: var(--ink); font: 16px/1.45 system-ui, sans-serif; }
  header { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 20px; padding: 12px 20px;
    background: var(--ink); color: var(--paper); }
  header strong { margin-right: auto; font-size: 20px; letter-spacing: -0.03em; }
  header a { color: inherit; padding: 6px 0; }
  header a[aria-current] { font-weight: 700; text-decoration-color: var(--yellow); text-decoration-thickness: 3px; }
  main { max-width: 860px; margin: 0 auto; padding: 24px 20px 48px; }
  main.narrow { max-width: 420px; padding-top: 12vh; }
  h1 { margin: 0 0 16px; font-size: 28px; line-height: 1.15; }
  h2 { margin: 36px 0 10px; font-size: 20px; }
  dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin: 0; }
  dl div { padding: 12px 14px; border: 2px solid var(--ink); border-radius: 8px; background: #fff; }
  dl div:first-child { background: var(--yellow); }
  dt { font-size: 14px; }
  dd { margin: 0; font-size: 30px; font-weight: 800; line-height: 1.2; font-variant-numeric: tabular-nums; }
  .table { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
  th, td { padding: 9px 14px 9px 0; border-bottom: 1px solid var(--line); text-align: left; white-space: nowrap; }
  th { font-size: 14px; }
  form { margin: 0; }
  label { display: grid; gap: 6px; font-weight: 600; }
  input { width: 100%; padding: 10px 12px; border: 2px solid var(--ink); border-radius: 6px; background: #fff;
    color: inherit; font: inherit; font-size: 18px; }
  button { padding: 10px 16px; border: 2px solid var(--ink); border-radius: 6px; background: var(--yellow);
    color: var(--ink); font: inherit; font-weight: 700; cursor: pointer; }
  button.plain { padding: 5px 12px; background: transparent; color: inherit; border-color: currentColor; }
  :focus-visible { outline: 3px solid #2f7dd1; outline-offset: 2px; }
  .stack { display: grid; gap: 14px; }
  .row { display: flex; flex-wrap: wrap; align-items: end; gap: 10px; }
  .row label { flex: 1 1 240px; }
  ul { margin: 0; padding: 0; list-style: none; }
  li { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 52px;
    border-bottom: 1px solid var(--line); overflow-wrap: anywhere; }
  @media (max-width: 560px) {
    header strong { width: 100%; }
    header form { margin-left: auto; }
    th, td { padding-right: 10px; font-size: 14px; white-space: normal; vertical-align: top; }
  }
  .problem { margin: 0 0 16px; padding: 10px 14px; border-left: 5px solid #c0392b; background: #fff; }
`;
