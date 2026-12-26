import { groups, vocabulary, ids, problem, serialize } from "./schema.mjs";

const $ = selector => document.querySelector(selector);
const make = (tag, text = "", cls = "") => {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = cls;
  return el;
};
const press = (button,on) => button.setAttribute("aria-pressed", String(on));
const group = tag => "v" + Object.values(groups).findIndex(list => list.includes(tag));
const dialog = $("dialog");
const data = await fetch("/api").then(r => r.json());
const { items, tags, session } = data;
const original = structuredClone(tags);
items.forEach((x,i) => x.index = i);
const reviewed = new Set(data.reviewed);
const history = [];
const pageSize = 36;
let kind = "All", active = "", missing = false, page = 0, results = [];
let focused, sequence, pos;
let pending = 0, failure = "", queue = Promise.resolve();

function status() {
  const message = failure || (pending ? "Saving…" : "Saved locally");
  $("#save").textContent = failure ? "Unsaved" : message;
  $("#feedback").textContent = message;
  $("#notice").textContent = failure;
  $("#notice").hidden = !failure;
  for (const id of ["#save","#feedback"]) $(id).classList.toggle("failed",!!failure);
}

function edit(item, next, done, remember = true) {
  if (problem(next)) return;
  const id = item.id;
  if (tags[id].join() === next.join() && reviewed.has(id) === done) return;
  if (remember) history.push({item, tags:tags[id], done:reviewed.has(id)});
  for (const key of ids(item)) tags[key] = next;
  if (done) reviewed.add(id);
  else reviewed.delete(id);
  pending++;
  status();
  queue = queue.then(async () => {
    if (failure) return;
    const response = await fetch("/edit", {
      method:"POST", headers:{"Content-Type":"application/json","X-Review":session},
      body: JSON.stringify({ id, tags:next, reviewed:done, revision:data.revision }),
    });
    const result = await response.json();
    if (!response.ok) throw Error(result);
    data.revision = result.revision;
  }).catch(e => {
    failure = e.message + " Export all to keep your current edits.";
  }).finally(() => { pending--; status(); });
  render(false);
  if (dialog.open) showChoices();
}
window.addEventListener("beforeunload", e => {
  if (pending || failure) { e.preventDefault(); e.returnValue = ""; }
});
$("#undo").onclick = () => {
  const last = history.pop();
  if (last) edit(last.item, last.tags, last.done, false);
};
$("#export").onclick = () => {
  const a = make("a");
  a.download = "asset-tags.json";
  a.href = URL.createObjectURL(new Blob([serialize(tags)],{type:"application/json"}));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
};
$("#export").disabled = false;

function choose(tag) {
  active = tag;
  missing = false;
  $("#tags").value = tag;
  render();
}
const buttons = new Map([["",$("#all")]]);
$("#all").onclick = () => choose("");
$("#tags").add(new Option("All tags",""));
for (const [name,list] of Object.entries(groups)) {
  $("#sidebar").append(make("h3",name));
  const opt = make("optgroup");
  opt.label = name;
  for (const tag of list) {
    const b = make("button",tag);
    b.title = "Review " + tag + " and find missing matches";
    b.append(make("span"));
    b.onclick = () => choose(tag);
    buttons.set(tag,b);
    $("#sidebar").append(b);
    opt.append(new Option(tag,tag));
  }
  $("#tags").append(opt);
}
$("#tags").onchange = e => choose(e.target.value);
$("#mode").onclick = e => {
  if (e.target.tagName !== "BUTTON") return;
  missing = e.target === $("#mode").lastElementChild;
  render();
};
function setKind(value) {
  kind = value;
  const choices = [...new Set(items.filter(x => kind === "All" || x.kind === kind).map(x=>x.category))];
  $("#category").replaceChildren(new Option("All categories",""),...choices.map(c=>new Option(c,c)));
  for (const b of $("#kind").children) press(b, b.textContent === kind);
  render();
}
$("#kind").onclick = e => { if (e.target.tagName === "BUTTON") setKind(e.target.textContent); };
$("#search").oninput = $("#category").onchange = $("#state").onchange = () => render();
$("#reset").onclick = () => {
  $("#search").value = $("#tags").value = active = "";
  $("#state").selectedIndex = 0;
  missing = false;
  setKind("All");
};
$("#prev").onclick = () => { page--; render(false,true); };
$("#next").onclick = () => { page++; render(false,true); };

function render(reset = true, scroll = reset) {
  const query = $("#search").value.trim().toLowerCase().split(/\s+/);
  const category = $("#category").value, state = $("#state").selectedIndex;
  const pool = items.filter(item => {
    if (kind !== "All" && kind !== item.kind || category && category !== item.category) return false;
    if (state && reviewed.has(item.id) !== (state === 2)) return false;
    const words = [item.label,item.category,item.sub,item.fit,item.slot,...ids(item)].join(" ").toLowerCase();
    return query.every(q=>words.includes(q));
  });
  for (const [tag,b] of buttons) {
    press(b, active === tag);
    if (tag) b.lastElementChild.textContent = pool.filter(x=>tags[x.id].includes(tag)).length;
    else b.replaceChildren("All tags",make("span",pool.length));
  }
  results = pool.filter(x=>!active || tags[x.id].includes(active) !== missing);
  const pages = Math.max(1, Math.ceil(results.length / pageSize));
  page = reset ? 0 : Math.min(page,pages-1);
  $("#title").textContent = active || "All assets";
  $("#mode").hidden = !active;
  press($("#mode").firstElementChild,!missing);
  press($("#mode").lastElementChild,missing);
  $("#total").textContent = results.length + (results.length === 1 ? " asset" : " assets");
  $("#page").textContent = (page+1) + " / " + pages;
  $("#prev").disabled = page === 0;
  $("#next").disabled = page === pages - 1;
  $("#count").textContent = reviewed.size + " of " + items.length + " reviewed";
  $("#progress").max = items.length;
  $("#progress").value = reviewed.size;
  $("#undo").disabled = !history.length;
  const cards = results.slice(page*pageSize,(page+1)*pageSize).map(card);
  if (!cards.length) cards.push(make("div","No matching assets. Try another tag or reset the filters.","empty"));
  $("#grid").replaceChildren(...cards);
  if (scroll) $("main").scrollTop = 0;
}

function card(item) {
  const done = reviewed.has(item.id);
  const el = make("article","",done ? "approved" : "");
  const open = make("button","","open");
  const art = make("span","","art"), img = make("img");
  img.alt = "";
  img.src = "/thumb/" + item.index;
  art.append(img);
  const info = make("span","","info"), chips = make("span","","chips");
  for (const tag of tags[item.id]) chips.append(make("span",tag,group(tag)));
  info.append(make("small",item.category + (item.legacy ? " · Legacy" : "")),make("strong",item.label),chips);
  open.append(art,info);
  open.onclick = () => { sequence = results; show(sequence.indexOf(item)); };
  const check = make("button",done ? "✓" : "","check");
  check.title = done ? "Mark to review" : "Mark reviewed";
  check.setAttribute("aria-label",check.title + " · " + item.label);
  check.onclick = () => edit(item,tags[item.id],!done);
  el.append(open,check);
  if (active) {
    const next = toggle(tags[item.id],active,false);
    const issue = problem(next);
    const b = make("button",issue ? "Edit tags…" : (missing ? "＋ Add " : "− Remove ") + active,"bulk");
    if (issue) b.title = issue;
    b.onclick = issue ? open.onclick : () => edit(item,next,done);
    el.append(b);
  }
  return el;
}

function toggle(current, tag, swap) {
  if (current.includes(tag)) return current.filter(t => t !== tag);
  const next = [...current,tag];
  if (swap) {
    for (const choices of [groups.Presentation.slice(0,3),["Minimal","Detailed"]]) {
      if (!choices.includes(tag)) continue;
      const old = current.find(t => choices.includes(t));
      if (old) next.splice(next.indexOf(old),1);
    }
    // A single required presentation chip must also be replaceable at the five-tag cap.
    if (next.length > 5 && groups.Presentation.includes(tag) &&
        current.filter(t => groups.Presentation.includes(t)).length === 1) {
      next.splice(next.findIndex(t => groups.Presentation.includes(t)),1);
    }
  }
  return vocabulary.filter(t => next.includes(t));
}

function show(index) {
  if (index < 0 || index >= sequence.length) return;
  focused = sequence[index];
  pos = index;
  $("#type").textContent = [focused.category,focused.fit,focused.legacy && "Legacy"].filter(Boolean).join(" · ");
  $("#name").textContent = focused.label;
  $("#id").textContent = [focused.sub,...ids(focused)].filter(Boolean).join(" · ");
  $("#large").src = "/thumb/" + focused.index;
  $("#back").disabled = !pos;
  $("#forward").disabled = pos === sequence.length-1;
  $("#advance").textContent = $("#forward").disabled ? "Approve & close" : "Approve & next";
  showChoices();
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function showChoices() {
  const list = tags[focused.id];
  const options = $("#options");
  options.replaceChildren();
  for (const [name,choices] of Object.entries(groups)) {
    const h = make("h3",name,group(choices[0]));
    h.append(make("em",name === "Presentation" ? "1–2 required" : "Up to 2"));
    const wrap = make("div","","chips");
    for (const tag of choices) {
      const next = toggle(list,tag,true);
      const b = make("button",tag,"choice " + group(tag));
      press(b,list.includes(tag));
      b.title = problem(next) || (list.includes(tag) ? "Remove " + tag : "Select " + tag);
      b.disabled = !!problem(next);
      b.onclick = () => edit(focused,next,reviewed.has(focused.id));
      wrap.append(b);
    }
    options.append(h,wrap);
  }
  $("#hint").textContent = list.length + " / 5 tags";
  $("#revert").disabled = original[focused.id].join() === list.join();
  $("#done").textContent = reviewed.has(focused.id) ? "✓ Reviewed" : "Mark reviewed";
  press($("#done"),reviewed.has(focused.id));
}
$("#revert").title = "Restore tags from when this page opened";
$("#revert").onclick = () => edit(focused,original[focused.id],data.reviewed.includes(focused.id));
$("#close").onclick = () => dialog.close();
$("#done").onclick = () => edit(focused,tags[focused.id],!reviewed.has(focused.id));
$("#advance").onclick = () => {
  edit(focused,tags[focused.id],true);
  if (pos+1 < sequence.length) show(pos+1);
  else dialog.close();
};
$("#back").onclick = () => show(pos-1);
$("#forward").onclick = () => show(pos+1);
dialog.onkeydown = e => {
  if (e.key === "ArrowLeft") show(pos-1);
  if (e.key === "ArrowRight") show(pos+1);
};
dialog.onclick = e => { if (e.target === dialog) dialog.close(); };
dialog.onclose = () => {
  const i = results.indexOf(focused);
  if (i < 0) return;
  page = Math.floor(i/pageSize);
  render(false);
  const current = document.querySelectorAll(".open")[i%pageSize];
  current.focus({preventScroll:true});
  current.scrollIntoView({block:"nearest"});
};
status();
setKind("All");
