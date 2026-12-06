import * as vscode from 'vscode';
import * as assert from 'node:assert/strict';
import * as path from 'node:path';
import * as fs from 'node:fs/promises';
export async function run(): Promise<void> {
  const extension = vscode.extensions.getExtension('geb-algebra.hakba');
  assert.ok(extension);await extension.activate();
  const root = vscode.workspace.workspaceFolders![0].uri.fsPath;
  const uri = vscode.Uri.file(path.join(root,'links.md'));
  const doc = await vscode.workspace.openTextDocument(uri);await vscode.window.showTextDocument(doc);
  const links = await vscode.commands.executeCommand<vscode.DocumentLink[]>('vscode.executeLinkProvider',uri);
  assert.equal(links.length,4);
  assert.ok(links.every(link=>link.target?.scheme === 'command'));
  async function waitForMissing(expected: boolean): Promise<void> {
    for (let attempt = 0; attempt < 100; attempt++) {
      const warnings = vscode.languages.getDiagnostics(uri).filter(item => item.source === 'HAKBa');
      if (warnings.some(item => item.message === 'Link target not found: missing.md') === expected) return;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    assert.fail(`Missing-link warning did not become ${expected}`);
  }
  await waitForMissing(true);
  await fs.writeFile(path.join(root, 'missing.md'), '# Created');
  await waitForMissing(false);
  await fs.unlink(path.join(root, 'missing.md'));
  await waitForMissing(true);

  // File-backed documents are deliberately required by the provider.
  const partial = vscode.Uri.file(path.join(root,'partial.md'));await fs.writeFile(partial.fsPath,'[[');
  await vscode.workspace.openTextDocument(partial);
  const completions = await vscode.commands.executeCommand<vscode.CompletionList>('vscode.executeCompletionItemProvider',partial,new vscode.Position(0,2),'[');
  assert.ok(completions.items.some(item=>item.label === 'data.csv'));
  assert.ok(completions.items.some(item=>item.label === '日本語 空白.md'));
  await vscode.commands.executeCommand('hakba.openLink',uri.fsPath,'日本語 空白.md');
  assert.equal(vscode.window.activeTextEditor?.document.uri.fsPath,path.join(root,'日本語 空白.md'));
  await vscode.commands.executeCommand('hakba.openLink',uri.fsPath,'data.csv');
  assert.equal(vscode.window.activeTextEditor?.document.uri.fsPath,path.join(root,'data.csv'));
  await vscode.commands.executeCommand('hakba.openLink',uri.fsPath,'picture.png');
  assert.ok(vscode.window.tabGroups.all.some(group=>group.tabs.some(tab=>tab.label === 'picture.png')));
  await vscode.commands.executeCommand('hakba.openLink',uri.fsPath,'_knowledges/new.md');
  assert.match(await fs.readFile(path.join(root,'_knowledges/new.md'),'utf8'),/draft: true/);
  await vscode.commands.executeCommand('hakba.openLink',uri.fsPath,'missing.csv');
  await assert.rejects(fs.stat(path.join(root,'missing.csv')),{code:'ENOENT'});
  await vscode.commands.executeCommand('hakba.initialize',vscode.Uri.file(root));
  await vscode.commands.executeCommand('hakba.initialize',vscode.Uri.file(root));
  assert.ok((await fs.stat(path.join(root,'_index.md'))).isFile());
  const lenses = await vscode.commands.executeCommand<vscode.CodeLens[]>('vscode.executeCodeLensProvider',uri);
  assert.ok(lenses.some(lens=>lens.command?.title.includes('No Git history')));
  const turtle = vscode.Uri.file(path.join(root, '_knowledges/ontology.ttl'));
  const turtleBody = '<urn:test:Concept> a <http://www.w3.org/2002/07/owl#Class> .\n';
  await fs.writeFile(turtle.fsPath, '# draft: true\n# version: 2\n' + turtleBody);
  const tracked = vscode.Uri.file(path.join(root, '_knowledges/uses-ontology.md'));
  await fs.writeFile(tracked.fsPath, '---\ndraft: true # pending\nontology:\n  - path: _knowledges/ontology.ttl\n    version: 1\n---\n');
  const trackedDocument = await vscode.workspace.openTextDocument(tracked);
  await vscode.window.showTextDocument(trackedDocument);
  async function toggleDraft(target: vscode.Uri, title: string) {
    await vscode.workspace.openTextDocument(target);
    const controls = await vscode.commands.executeCommand<vscode.CodeLens[]>('vscode.executeCodeLensProvider', target);
    const control = controls.find(lens => lens.command?.title === title);
    assert.ok(control?.command);
    await vscode.commands.executeCommand(control.command.command, ...control.command.arguments!);
  }
  await toggleDraft(tracked, 'Approve this Knowledge');
  assert.match(await fs.readFile(tracked.fsPath, 'utf8'), /draft: false # pending/);
  const outdated = () => vscode.languages.getDiagnostics(tracked).find(item => item.code === 'outdated-ontology');
  assert.equal(outdated(), undefined);
  await toggleDraft(turtle, 'Approve this Knowledge');
  for (let attempt = 0; attempt < 100 && !outdated(); attempt++) {
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  assert.equal(outdated()?.range.start.line, 4);
  assert.match(outdated()!.message, /current approved version is 2/);
  await toggleDraft(turtle, 'Mark as draft');
  for (let attempt = 0; attempt < 100 && outdated(); attempt++) {
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  assert.equal(outdated(), undefined);
  await vscode.commands.executeCommand('hakba.showOntology', turtle);
  const ontologyTab = () => vscode.window.tabGroups.all.flatMap(group => group.tabs).find(tab => tab.label === 'Space Ontology');
  for (let attempt = 0; attempt < 100 && !ontologyTab(); attempt++) {
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  const tab = ontologyTab();
  assert.ok(tab?.input instanceof vscode.TabInputWebview, 'Space Ontology webview should open');
  await vscode.window.tabGroups.close(tab);
  console.log('HAKBa Extension Host integration passed');
}
