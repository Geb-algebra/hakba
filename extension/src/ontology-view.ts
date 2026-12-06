import * as vscode from 'vscode';
import * as path from 'node:path';
import {randomBytes} from 'node:crypto';
import {resolveTarget} from './core';
import {loadOntology} from './ontology';

type Location = {root: string; selected: string};

export function ontologyView(context: vscode.ExtensionContext, location: (uri?: vscode.Uri) => Promise<Location>) {
  let panel: vscode.WebviewPanel | undefined;
  let target: Location;
  let revision = 0;
  let sourceFiles = new Set<string>();
  const watcher = vscode.workspace.createFileSystemWatcher('**/{*.[tT][tT][lL],_index.md}');
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function refresh(uri?: vscode.Uri) {
    const current = panel;
    if (!current) return;
    const request = ++revision;
    try {
      if (uri) {
        const next = await location(uri);
        if (request !== revision || panel !== current) return;
        target = next;
        sourceFiles.clear();
      }
      const data = await loadOntology(target.root, target.selected);
      if (request !== revision || panel !== current) return;
      target = {...target, selected: path.resolve(target.root, data.space)};
      sourceFiles = new Set(data.files);
      await current.webview.postMessage({type: 'graph', data});
    } catch (error) {
      if (request !== revision || panel !== current) return;
      sourceFiles.clear();
      await current.webview.postMessage({type: 'error', message: (error as Error).message});
    }
  }

  function schedule() {
    if (!panel) return;
    clearTimeout(timer);
    timer = setTimeout(() => {void refresh();}, 100);
  }

  context.subscriptions.push(watcher, watcher.onDidChange(schedule), watcher.onDidCreate(schedule), watcher.onDidDelete(schedule),
    vscode.workspace.onDidSaveTextDocument(doc => {
      if (doc.uri.scheme === 'file' && /(?:\.ttl|[/\\]_index\.md)$/i.test(doc.fileName)) schedule();
    }),
    vscode.window.onDidChangeActiveTextEditor(editor => {
      if (panel && editor?.document.uri.scheme === 'file') {
        clearTimeout(timer);
        void refresh(editor.document.uri);
      }
    }),
    {dispose() {clearTimeout(timer); panel?.dispose();}});

  return async (uri?: vscode.Uri) => {
    target = await location(uri);
    sourceFiles.clear();
    if (panel) {
      panel.reveal(vscode.ViewColumn.Beside, true);
      await refresh();
      return;
    }
    const media = vscode.Uri.joinPath(context.extensionUri, 'media');
    const scripts = vscode.Uri.joinPath(context.extensionUri, 'out');
    const current = vscode.window.createWebviewPanel('hakba.ontology', 'Space Ontology', {
      viewColumn: vscode.ViewColumn.Beside, preserveFocus: true
    }, {enableScripts: true, retainContextWhenHidden: true, localResourceRoots: [media, scripts]});
    panel = current;
    const messages = current.webview.onDidReceiveMessage(async message => {
      if (message?.type === 'ready' || message?.type === 'refresh') await refresh();
      if (message?.type !== 'open' || typeof message.file !== 'string' || !sourceFiles.has(message.file)) return;
      try {
        const file = await resolveTarget(target.root, message.file);
        await vscode.window.showTextDocument(vscode.Uri.file(file), {viewColumn: vscode.ViewColumn.One, preview: true});
      } catch (error) {
        void vscode.window.showErrorMessage('HAKBa: ' + (error as Error).message);
      }
    });
    current.onDidDispose(() => {
      messages.dispose();
      clearTimeout(timer);
      if (panel === current) panel = undefined;
    });
    const nonce = randomBytes(16).toString('hex');
    const script = current.webview.asWebviewUri(vscode.Uri.joinPath(scripts, 'ontology-view.js'));
    const style = current.webview.asWebviewUri(vscode.Uri.joinPath(media, 'ontology.css'));
    current.webview.html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${current.webview.cspSource}; script-src 'nonce-${nonce}';">
      <title>Space Ontology</title><link id="__________cytoscape_stylesheet" rel="stylesheet" href="${style}"></head>
      <body><header><strong id="space"></strong>
      <input id="search" type="search" aria-label="Find a concept" placeholder="Find a concept">
      <label><input id="drafts" type="checkbox"> Include drafts</label>
      <button id="refresh">Refresh</button></header>
      <div id="status" role="status"></div>
      <main><div id="graph" aria-label="Ontology graph"></div><aside id="details" hidden aria-label="Definition details"></aside></main>
      <script nonce="${nonce}" src="${script}"></script></body></html>`;
  };
}
