import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import {pathToFileURL} from 'node:url';
import {Parser, Quad} from 'n3';
import {ancestorSpaces, resolveTarget} from './core';

const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#';
const RDFS = 'http://www.w3.org/2000/01/rdf-schema#';
const OWL = 'http://www.w3.org/2002/07/owl#';
const SKOS = 'http://www.w3.org/2004/02/skos/core#';
const DCT = 'http://purl.org/dc/terms/';
const declaration = /^#[ \t]*draft\b/;

export function turtleVersion(text: string): number | undefined {
  const header = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const body = header.findIndex(line => line.trim() && !line.trimStart().startsWith('#'));
  const versions = header.slice(0, body < 0 ? undefined : body).filter(line => /^#[ \t]*version\b/.test(line.trimStart()));
  if (versions.length !== 1) return;
  const value = Number(/^# version: ([1-9][0-9]*)$/.exec(versions[0])?.[1]);
  if (Number.isSafeInteger(value)) return value;
}

export function turtleDraftField(text: string) {
  const first = /^(\uFEFF?)# draft: (true|false)(?=\r?\n|$)/.exec(text);
  if (!first) return;
  const start = first[0].length - first[2].length;
  const end = first[0].length;
  if (!approvedTurtle(text.slice(0, start) + 'false' + text.slice(end))) return;
  return {draft: first[2] === 'true', start, end};
}

export function approvedTurtle(text: string): boolean {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const body = lines.findIndex(line => line.trim() && !line.trimStart().startsWith('#'));
  return lines[0] === '# draft: false' &&
    lines.slice(0, body < 0 ? undefined : body).filter(line => declaration.test(line.trimStart())).length === 1;
}

export function approveTurtle(text: string): string {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const body = lines.findIndex(line => line.trim() && !line.trimStart().startsWith('#'));
  const end = body < 0 ? lines.length : body;
  return [text.startsWith('\uFEFF') ? '\uFEFF# draft: false' : '# draft: false',
    ...lines.slice(0, end).filter(line => !declaration.test(line.trimStart())), ...lines.slice(end)].join(eol);
}

export function parseTurtle(text: string, file: string, index = 0): Quad[] {
  return new Parser({format: 'text/turtle', baseIRI: pathToFileURL(file).href, blankNodePrefix: 'file' + index + '_'})
    .parse(text.replace(/^\uFEFF/, ''));
}

interface Origin {file: string; space: string; approved: boolean}
interface Statement extends Origin {predicate: string; value: string; language?: string}
interface OntologyNode {id: string; statements: Statement[]}
interface OntologyEdge extends Origin {source: string; target: string; label: string}
interface OntologyFile extends Origin {quads: Quad[]}
const types = new Set([OWL + 'Class', RDFS + 'Class', OWL + 'ObjectProperty', OWL + 'DatatypeProperty',
  OWL + 'AnnotationProperty', RDF + 'Property']);
const relationships = new Map([
  [RDFS + 'subClassOf', 'subClassOf'], [RDFS + 'subPropertyOf', 'subPropertyOf'],
  [RDFS + 'domain', 'domain'], [RDFS + 'range', 'range'], [OWL + 'inverseOf', 'inverseOf'],
  [OWL + 'equivalentClass', 'equivalentClass'], [OWL + 'equivalentProperty', 'equivalentProperty'],
  [OWL + 'disjointWith', 'disjointWith']
]);
const annotations = new Map([
  [RDF + 'type', 'type'], [SKOS + 'prefLabel', 'prefLabel'], [SKOS + 'altLabel', 'altLabel'],
  [SKOS + 'definition', 'definition'], [RDFS + 'comment', 'comment'], [DCT + 'source', 'source']
]);

export function ontologyGraph(files: OntologyFile[]) {
  const nodes = new Map<string, OntologyNode>();
  const edges: OntologyEdge[] = [];
  function node(id: string) {
    let item = nodes.get(id);
    if (!item) {
      item = {id, statements: []};
      nodes.set(id, item);
    }
    return item;
  }
  for (const {quads, ...origin} of files) {
    for (const {subject, predicate, object} of quads) {
      if (subject.termType === 'NamedNode' && predicate.value === RDF + 'type' && types.has(object.value)) node(subject.value);
    }
  }
  function edge(source: string, target: string, label: string, origin: Origin) {
    node(source);
    node(target);
    edges.push({...origin, source, target, label});
  }
  for (const {quads, ...origin} of files) {
    const blankStatements = new Map<string, Quad[]>();
    for (const quad of quads) {
      if (quad.subject.termType !== 'BlankNode') continue;
      const id = quad.subject.value;
      const statements = blankStatements.get(id);
      if (statements) statements.push(quad);
      else blankStatements.set(id, [quad]);
    }
    for (const {subject, predicate, object} of quads) {
      if (subject.termType !== 'NamedNode') continue;
      const name = relationships.get(predicate.value);
      if (name && object.termType === 'NamedNode') edge(subject.value, object.value, name, origin);
      if (predicate.value !== RDFS + 'subClassOf' || object.termType !== 'BlankNode') continue;
      const restriction = blankStatements.get(object.value) ?? [];
      if (!restriction.some(quad => quad.predicate.value === RDF + 'type' && quad.object.value === OWL + 'Restriction')) continue;
      const property = restriction.find(quad => quad.predicate.value === OWL + 'onProperty' && quad.object.termType === 'NamedNode');
      if (!property) continue;
      for (const quad of restriction) {
        const kind = ['someValuesFrom', 'allValuesFrom'].find(value => quad.predicate.value === OWL + value);
        if (kind && quad.object.termType === 'NamedNode') {
          edge(subject.value, quad.object.value, kind + ' (' + property.object.value + ')', origin);
        }
      }
    }
  }
  for (const {quads, ...origin} of files) {
    for (const {subject, predicate, object} of quads) {
      const name = annotations.get(predicate.value);
      if (subject.termType !== 'NamedNode' || !name) continue;
      nodes.get(subject.value)?.statements.push({...origin, predicate: name, value: object.value,
        language: object.termType === 'Literal' ? object.language : undefined});
    }
  }
  return {nodes: [...nodes.values()], edges};
}

export async function loadOntology(root: string, selected: string) {
  const spaces = await ancestorSpaces(root, selected);
  const files: OntologyFile[] = [];
  const errors: {file: string; message: string}[] = [];
  const relative = (file: string) => path.relative(root, file).split(path.sep).join('/') || '.';
  let index = 0;

  async function visit(directory: string, space: string) {
    let entries;
    try {
      await resolveTarget(root, relative(directory));
      entries = await fs.readdir(directory, {withFileTypes: true});
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') errors.push({file: relative(directory), message: (error as Error).message});
      return;
    }
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      const filename = path.join(directory, entry.name);
      if (entry.isDirectory() && entry.name !== '.git') await visit(filename, space);
      if (!entry.isFile() || path.extname(entry.name).toLowerCase() !== '.ttl') continue;
      const file = relative(filename);
      try {
        const text = await fs.readFile(filename, 'utf8');
        files.push({file, space, approved: approvedTurtle(text), quads: parseTurtle(text, filename, index++)});
      } catch (error) {
        errors.push({file, message: (error as Error).message});
      }
    }
  }

  for (const space of spaces) {
    const directory = path.join(space, '_knowledges');
    try {
      if ((await fs.lstat(directory)).isDirectory()) await visit(directory, relative(space));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') errors.push({file: relative(directory), message: (error as Error).message});
    }
  }
  return {
    space: relative(spaces.at(-1)!),
    approved: ontologyGraph(files.filter(file => file.approved)),
    all: ontologyGraph(files),
    files: files.map(file => file.file),
    errors
  };
}
