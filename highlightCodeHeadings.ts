import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { PluginObj } from '@babel/core';
import * as ts from 'typescript/ast';
import { API } from 'typescript/sync';
import type { Plugin } from 'vite';

type TokenKind = 'keyword' | 'method' | 'property' | 'string' | 'number' | 'literal' | 'comment';
type Token = string | [text: string, kind: TokenKind];

const compiler = new API();

function tokenize(code: string): Token[] {
  using file = compiler.createSourceFile('heading.js', code);
  const source = file.sourceFile;
  const roles = new Map<number, TokenKind>();
  const visit = (node: ts.Node) => {
    if (ts.isPropertyAccessExpression(node)) {
      roles.set(node.name.getStart(source), 'property');
    }
    node.forEachChild(visit);
    if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
      const callee = node.expression;
      const name = ts.isPropertyAccessExpression(callee) ? callee.name : callee;
      if (ts.isIdentifier(name)) roles.set(name.getStart(source), 'method');
    }
  };
  visit(source);

  const scanner = ts.createScanner(false, ts.LanguageVariant.Standard, code);
  const tokens: Token[] = [];
  let plain = '';
  for (let token = scanner.scan(); token !== ts.SyntaxKind.EndOfFile; token = scanner.scan()) {
    const text = scanner.getTokenText();
    const kind = roles.get(scanner.getTokenStart()) ?? lexicalKind(token, text);
    if (!kind) {
      plain += text;
      continue;
    }
    if (plain) tokens.push(plain);
    plain = '';
    tokens.push([text, kind]);
  }
  if (plain) tokens.push(plain);
  return tokens;
}

function lexicalKind(token: ts.SyntaxKind, text: string): TokenKind | undefined {
  switch (token) {
    case ts.SyntaxKind.StringLiteral:
    case ts.SyntaxKind.NoSubstitutionTemplateLiteral:
      return 'string';
    case ts.SyntaxKind.NumericLiteral:
    case ts.SyntaxKind.BigIntLiteral:
      return 'number';
    case ts.SyntaxKind.TrueKeyword:
    case ts.SyntaxKind.FalseKeyword:
    case ts.SyntaxKind.NullKeyword:
      return 'literal';
    case ts.SyntaxKind.SingleLineCommentTrivia:
    case ts.SyntaxKind.MultiLineCommentTrivia:
      return 'comment';
    default:
      if (text === 'undefined') return 'literal';
      if (token >= ts.SyntaxKind.FirstKeyword && token <= ts.SyntaxKind.LastReservedWord) return 'keyword';
      if (token === ts.SyntaxKind.AwaitKeyword) return 'keyword';
  }
}

export default function highlightCodeHeadings({ types }: typeof import('@babel/core')): PluginObj {
  return {
    name: 'highlight-code-headings',
    visitor: {
      JSXOpeningElement(path) {
        const { name, attributes } = path.node;
        if (!types.isJSXIdentifier(name)) return;
        const isCallHeading = name.name === 'CallHeading';
        if (!isCallHeading && name.name !== 'CodeHeading' && name.name !== 'CodeFragment') return;
        for (const attribute of attributes) {
          if (!types.isJSXAttribute(attribute)) continue;
          if (!types.isJSXIdentifier(attribute.name, { name: 'code' }) &&
              !(isCallHeading && types.isJSXIdentifier(attribute.name, { name: 'receiver' }))) continue;
          const value = types.isJSXExpressionContainer(attribute.value) ? attribute.value.expression : attribute.value;
          const code = types.isStringLiteral(value) ? value.value
            : types.isTemplateLiteral(value) && value.expressions.length === 0 ? value.quasis[0].value.cooked
            : undefined;
          if (code == null) continue;

          attribute.value = types.jsxExpressionContainer(types.valueToNode(tokenize(code)));
        }
      },
    },
  };
}

const routeModule = 'virtual:highlighted-route-names';
const resolvedRouteModule = `\0${routeModule}`;

const apiPath = /^\/(?:(?:document|LanguageDetector|navigation|navigator|Temporal|Translator|window)(?:\.[\w$]+)*(?:\(\))?|[\w$]+(?:\.[\w$]+)*\(\))$/;

export function highlightRouteNames(): Plugin {
  let routeTreeFile: string;

  return {
    name: 'highlight-route-names',
    configResolved(config) {
      routeTreeFile = resolve(config.root, 'src/routeTree.gen.ts');
    },
    resolveId(id) {
      if (id === routeModule) return resolvedRouteModule;
    },
    async load(id) {
      if (id !== resolvedRouteModule) return;
      this.addWatchFile(routeTreeFile);
      using file = compiler.createSourceFile(routeTreeFile, await readFile(routeTreeFile, 'utf8'));
      const routes = file.sourceFile.statements.find(
        (node): node is ts.InterfaceDeclaration => ts.isInterfaceDeclaration(node) && node.name.text === 'FileRoutesByFullPath',
      );
      const tokens: Record<string, Token[]> = {};
      for (const member of routes?.members ?? []) {
        if (!ts.isPropertySignatureDeclaration(member) || !ts.isStringLiteral(member.name)) continue;

        const path = member.name.text;
        if (apiPath.test(path)) tokens[path] = ['/', ...tokenize(path.slice(1))];
      }
      return `export default ${JSON.stringify(tokens)};`;
    },
    hotUpdate({ file, modules }) {
      if (file !== routeTreeFile) return;
      const routeNames = this.environment.moduleGraph.getModuleById(resolvedRouteModule);
      if (routeNames) return [...modules, routeNames];
    },
  };
}
