import cytoscape, {type NodeSingular} from 'cytoscape';
import type {loadOntology} from '../src/ontology';

declare function acquireVsCodeApi(): {postMessage(message: unknown): void};
type Snapshot = Awaited<ReturnType<typeof loadOntology>>;
type Graph = Snapshot['all'];
type OntologyNode = Graph['nodes'][number];
type FieldValue = {value: string; language?: string; file?: string; iri?: string};
const relationNames = new Map([
  ['subClassOf', 'Subclass of'], ['subPropertyOf', 'Subproperty of'],
  ['domain', 'Applies to'], ['range', 'Value type'],
  ['inverseOf', 'Inverse of'], ['equivalentClass', 'Equivalent class'],
  ['equivalentProperty', 'Equivalent property'], ['disjointWith', 'Disjoint with']
]);

const vscode = acquireVsCodeApi();
const space = document.querySelector<HTMLElement>('#space')!;
const drafts = document.querySelector<HTMLInputElement>('#drafts')!;
const search = document.querySelector<HTMLInputElement>('#search')!;
const status = document.querySelector<HTMLElement>('#status')!;
const details = document.querySelector<HTMLElement>('#details')!;
const css = getComputedStyle(document.body);
const color = (name: string, fallback: string) => css.getPropertyValue('--vscode-' + name).trim() || fallback;
const graph = cytoscape({
  container: document.querySelector<HTMLElement>('#graph')!,
  style: [
    {selector: 'node', style: {label: 'data(label)', color: color('editor-foreground', '#888'),
      'background-color': color('textLink-foreground', '#408bd1'), 'font-size': 12}},
    {selector: 'edge', style: {label: 'data(label)', color: color('editor-foreground', '#888'),
      'line-color': color('descriptionForeground', '#888'), 'target-arrow-color': color('descriptionForeground', '#888'),
      'target-arrow-shape': 'triangle', 'curve-style': 'bezier', 'font-size': 9, width: 1}},
    {selector: '.draft', style: {opacity: 0.65}},
    {selector: '.hovered', style: {'overlay-color': color('focusBorder', '#408bd1'), 'overlay-opacity': 0.3}},
    {selector: '.dim', style: {opacity: 0.15}}
  ]
});
let snapshot: Snapshot | undefined;
let hovered: NodeSingular | undefined;
let dismissTimer: ReturnType<typeof setTimeout> | undefined;

function shortId(id: string) {
  return id.split(/[#/:]/).filter(Boolean).at(-1) ?? id;
}

function label(node: OntologyNode) {
  const labels = node.statements.filter(statement => statement.predicate === 'prefLabel');
  return (labels.find(statement => statement.language === navigator.language) ??
    labels.find(statement => statement.language === navigator.language.split('-')[0]) ?? labels[0])?.value ||
    shortId(node.id);
}

function relationLabel(key: string, names: Map<string, string>) {
  const restriction = /^(someValuesFrom|allValuesFrom) \((.+)\)$/.exec(key);
  if (!restriction) return relationNames.get(key) ?? key;
  const [, kind, iri] = restriction;
  const property = names.get(iri) ?? shortId(iri);
  return kind === 'someValuesFrom' ? property + ' (some values)' : property + ' (all values)';
}

function appendValues(container: HTMLElement, values: FieldValue[], tag: 'dd' | 'h2' | 'p') {
  const unique = new Map<string, {item: FieldValue; files: Set<string>}>();
  for (const item of values) {
    const key = JSON.stringify([item.value, item.language, item.iri]);
    const entry = unique.get(key) ?? {item, files: new Set<string>()};
    if (item.file) entry.files.add(item.file);
    unique.set(key, entry);
  }
  for (const {item, files} of unique.values()) {
    const value = document.createElement(tag);
    const text = document.createElement('span');
    text.textContent = item.value;
    if (item.language) text.lang = item.language;
    value.append(text);
    if (item.language) {
      const language = document.createElement('small');
      language.className = 'field-language';
      language.textContent = item.language;
      value.append(language);
    }
    const context = item.iri ? [item.iri, ...files] : [...files];
    if (context.length) value.title = context.join('\n');
    container.append(value);
  }
}

function field(list: HTMLDListElement, name: string, values: FieldValue[]) {
  const term = document.createElement('dt');
  term.textContent = name;
  list.append(term);
  appendValues(list, values, 'dd');
}

function section(title: string) {
  const heading = document.createElement('h2');
  heading.textContent = title;
  const list = document.createElement('dl');
  details.append(heading, list);
  return list;
}

function showDetails(id: string) {
  details.replaceChildren();
  const data = drafts.checked ? snapshot?.all : snapshot?.approved;
  if (!data) return;
  const node = data.nodes.find(item => item.id === id);
  if (!node) return;

  const statements = (predicate: string) => node.statements.filter(item => item.predicate === predicate);
  const overview = document.createElement('div');
  overview.className = 'concept-overview';
  const identifier = document.createElement('code');
  identifier.textContent = node.id;
  overview.append(identifier);
  const labels = statements('prefLabel');
  appendValues(overview, labels.length ? labels : [{value: label(node)}], 'h2');
  appendValues(overview, statements('definition'), 'p');
  details.append(overview);

  const properties = [
    ['Type', statements('type').map(item => ({...item,
      value: item.value.startsWith('http://www.w3.org/') ? shortId(item.value).replace(/([a-z])([A-Z])/g, '$1 $2') : item.value}))],
    ['Alternative labels', statements('altLabel')],
    ['Notes', statements('comment')],
    ['Definition sources', statements('source')]
  ] as const;
  const populated = properties.filter(([, values]) => values.length);
  if (populated.length) {
    const list = section('Properties');
    for (const [name, values] of populated) field(list, name, values);
  }

  const edges = data.edges.filter(edge => edge.source === id || edge.target === id);
  if (edges.length) {
    const names = new Map(data.nodes.map(item => [item.id, label(item)]));
    const list = section('Relationships');
    const groups = new Map<string, FieldValue[]>();
    for (const edge of edges) {
      const outgoing = edge.source === id;
      const related = outgoing ? edge.target : edge.source;
      const name = (outgoing ? '→ ' : '← ') + relationLabel(edge.label, names);
      const values = groups.get(name) ?? [];
      values.push({value: names.get(related) ?? shortId(related), iri: related, file: edge.file});
      groups.set(name, values);
    }
    for (const [name, values] of groups) field(list, name, values);
  }

  const origins = new Map([...node.statements, ...edges].map(origin => [origin.file, origin]));
  if (origins.size) {
    const list = section('Files');
    for (const [file, origin] of origins) {
      const term = document.createElement('dt');
      term.textContent = origin.space + ' · ' + (origin.approved ? 'Approved' : 'Draft');
      const value = document.createElement('dd');
      const button = document.createElement('button');
      button.textContent = file;
      button.addEventListener('click', () => vscode.postMessage({type: 'open', file}));
      value.append(button);
      list.append(term, value);
    }
  }
}

function dismissDetails() {
  clearTimeout(dismissTimer);
  hovered?.removeClass('hovered');
  hovered = undefined;
  details.hidden = true;
  details.replaceChildren();
}

function scheduleDismissal() {
  clearTimeout(dismissTimer);
  dismissTimer = setTimeout(() => {
    if (!details.matches(':hover, :focus-within')) dismissDetails();
  }, 450);
}

function showHover(node: NodeSingular) {
  clearTimeout(dismissTimer);
  if (hovered?.id() === node.id()) return;
  hovered?.removeClass('hovered');
  hovered = node;
  node.addClass('hovered');
  showDetails(node.data('iri'));
  details.scrollTop = 0;
  details.hidden = false;

  const graphArea = graph.container()!;
  const {x1, x2, y1, y2} = node.renderedBoundingBox({includeLabels: false});
  const width = details.offsetWidth;
  const gap = 10;
  const right = graphArea.clientWidth - x2;
  const left = x1;
  const sideFits = Math.max(left, right) >= width + gap;
  const x = sideFits ? (right >= left ? x2 + gap : x1 - width - gap) : (x1 + x2 - width) / 2;
  const below = graphArea.clientHeight - y2;
  details.style.maxHeight = sideFits ? '' : 'min(440px, 48%, ' + Math.max(0, Math.max(below, y1) - gap * 2) + 'px)';
  const height = details.offsetHeight;
  const y = sideFits ? y1 : (below >= y1 ? y2 + gap : y1 - height - gap);
  details.style.left = Math.max(gap, Math.min(x, graphArea.clientWidth - width - gap)) + 'px';
  details.style.top = Math.max(gap, Math.min(y, graphArea.clientHeight - height - gap)) + 'px';
}

function highlight() {
  const query = search.value.trim().toLowerCase();
  graph.nodes().forEach(node => {
    node.toggleClass('dim', !!query && !node.data('search').includes(query));
  });
  graph.edges().forEach(edge => {edge.toggleClass('dim', edge.source().hasClass('dim') && edge.target().hasClass('dim'));});
}

function render() {
  if (!snapshot) return;
  const data = drafts.checked ? snapshot.all : snapshot.approved;
  const approvedNodes = new Set(snapshot.approved.nodes.map(node => node.id));
  const ids = new Map(data.nodes.map((node, index) => [node.id, 'node-' + index]));
  const names = new Map(data.nodes.map(node => [node.id, label(node)]));
  dismissDetails();
  graph.elements().remove();
  graph.add([
    ...data.nodes.map(node => ({data: {id: ids.get(node.id), iri: node.id, label: label(node),
      search: [node.id, ...node.statements.map(statement => statement.value)].join(' ').toLowerCase()},
      classes: approvedNodes.has(node.id) ? '' : 'draft'})),
    ...data.edges.map((edge, index) => ({data: {id: 'edge-' + index, source: ids.get(edge.source),
      target: ids.get(edge.target), label: relationLabel(edge.label, names)}, classes: edge.approved ? '' : 'draft'}))
  ]);
  graph.layout({name: 'breadthfirst', directed: true, padding: 35}).run();
  highlight();
  space.textContent = snapshot.space;
  status.replaceChildren();
  if (!data.nodes.length) status.append(drafts.checked ? 'No ontology definitions in this Space.' : 'No approved ontology definitions in this Space.');
  for (const error of snapshot.errors) {
    const row = document.createElement('div');
    row.textContent = error.file + ' · ' + error.message;
    status.append(row);
  }
}

graph.on('mouseover', 'node', event => showHover(event.target));
graph.on('mouseout', 'node', scheduleDismissal);
graph.on('pan zoom grab resize', dismissDetails);
details.addEventListener('pointerenter', () => clearTimeout(dismissTimer));
details.addEventListener('pointerleave', scheduleDismissal);
details.addEventListener('focusout', scheduleDismissal);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') dismissDetails();
});
drafts.addEventListener('change', render);
search.addEventListener('input', highlight);
document.querySelector('#refresh')!.addEventListener('click', () => vscode.postMessage({type: 'refresh'}));
window.addEventListener('message', ({data: message}) => {
  if (message.type === 'graph') {
    snapshot = message.data;
    render();
  } else if (message.type === 'error') {
    snapshot = undefined;
    dismissDetails();
    graph.elements().remove();
    space.textContent = '';
    status.textContent = message.message;
  }
});
vscode.postMessage({type: 'ready'});
