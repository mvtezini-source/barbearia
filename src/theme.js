export const themeCss = `
  :root{
    color-scheme:dark;
    --bg:#0d0b09; --bg2:#17120d; --panel:rgba(32,25,19,.88); --panel2:#2a2017;
    --text:#f7ecdc; --muted:#c8b299; --faint:#9a8468;
    --gold:#e0aa4e; --gold2:#f4cf87; --red:#a63a32; --green:#7fc98a;
    --line:rgba(224,170,78,.22); --line2:rgba(247,236,220,.1);
    --free:rgba(255,255,255,.025); --busy:linear-gradient(145deg,#43301a,#2c2013);
    --shadow:0 24px 60px rgba(0,0,0,.45); --radius:20px;
  }
  *{box-sizing:border-box}
  html{scroll-behavior:smooth}
  body{
    margin:0;color:var(--text);
    font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;
    background:
      radial-gradient(900px 480px at 85% -10%,rgba(224,170,78,.18),transparent 60%),
      radial-gradient(700px 420px at -10% 20%,rgba(166,58,50,.14),transparent 55%),
      linear-gradient(180deg,var(--bg2),var(--bg) 420px);
    min-height:100vh;
  }
  body::before{
    content:"";position:fixed;inset:0 0 auto;height:6px;z-index:50;
    background:repeating-linear-gradient(45deg,var(--red) 0 18px,#f3e5cf 18px 36px,#28455c 36px 54px,#f3e5cf 54px 72px);
    opacity:.9;
  }
  h1,h2,h3{font-family:Georgia,"Times New Roman",serif;letter-spacing:.2px}
  h1{font-size:clamp(34px,5vw,56px);line-height:1.02;margin:0}
  h2{font-size:26px;margin:0 0 14px}
  h3{font-size:19px;margin:22px 0 10px;color:var(--gold2)}
  a{color:var(--gold2);text-decoration:none}
  a:hover{text-decoration:underline}
  .eyebrow{text-transform:uppercase;letter-spacing:.22em;font-size:12px;font-weight:800;color:var(--gold);margin-bottom:10px}
  .subtitle{color:var(--muted);line-height:1.55}
  .panel,.toolbar,.summary{
    background:var(--panel);border:1px solid var(--line);border-radius:var(--radius);
    box-shadow:var(--shadow);backdrop-filter:blur(10px);
  }
  .panel{padding:22px}
  input,select,textarea,button{
    font:inherit;color:var(--text);background:rgba(0,0,0,.32);
    border:1px solid var(--line2);border-radius:12px;padding:11px 13px;outline:none;
    transition:border-color .18s,box-shadow .18s,transform .18s,background .18s;
  }
  input:focus,select:focus,textarea:focus{border-color:var(--gold);box-shadow:0 0 0 3px rgba(224,170,78,.18)}
  button{cursor:pointer;background:linear-gradient(180deg,#34281b,#261c12);font-weight:650}
  button:hover{border-color:rgba(224,170,78,.65);transform:translateY(-1px)}
  button:active{transform:translateY(0)}
  button.primary{
    background:linear-gradient(135deg,var(--gold2),var(--gold) 55%,#b97e2c);
    color:#241604;border-color:transparent;font-weight:850;
    box-shadow:0 10px 24px rgba(224,170,78,.22);
  }
  button.danger{color:#ffc9c4;background:rgba(166,58,50,.16);border-color:rgba(255,150,140,.25);padding:7px 10px;font-size:13px}
  label{color:var(--muted);font-size:14px}
  ::selection{background:rgba(224,170,78,.35)}
  @media (prefers-reduced-motion:reduce){*{transition:none!important;scroll-behavior:auto!important}}
`;

export function brandMark(name = 'Luck Barbearia') {
  return `<div class="brand"><span class="brand-badge" aria-hidden="true">✂</span><span>${name}</span></div>`;
}

export const brandCss = `
  .brand{display:inline-flex;align-items:center;gap:10px;font-weight:900;letter-spacing:.04em}
  .brand-badge{
    display:grid;place-items:center;width:38px;height:38px;border-radius:50%;
    color:#241604;background:radial-gradient(circle at 30% 25%,#ffe9b8,var(--gold) 60%,#a87324);
    box-shadow:0 8px 20px rgba(224,170,78,.28);font-size:19px;
  }
`;
