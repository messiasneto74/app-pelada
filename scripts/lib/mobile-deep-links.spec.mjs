import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  assertAndroidDeepLinks,
  assertAndroidSdkLevels,
  assertIosOpenUrlForwarding,
  assertIosUrlScheme,
} from './mobile-deep-links.mjs';

function tmpFile(name, content) {
  const path = join(mkdtempSync(join(tmpdir(), 'cap9-')), name);
  writeFileSync(path, content);
  return path;
}

describe('mobile-deep-links', () => {
  it('Android manifest declara scheme e App Link /entrar', () => {
    expect(assertAndroidDeepLinks()).toBe(true);
  });

  it('iOS Info.plist declara URL scheme', () => {
    expect(assertIosUrlScheme()).toBe(true);
  });

  it('rejeita Android sem scheme', () => {
    const dir = mkdtempSync(join(tmpdir(), 'manifest-'));
    const path = join(dir, 'AndroidManifest.xml');
    writeFileSync(path, '<manifest></manifest>');
    expect(() => assertAndroidDeepLinks(path)).toThrow(/scheme com.messiasneto.vamoplay/);
  });

  it('rejeita Android sem App Link /entrar', () => {
    const dir = mkdtempSync(join(tmpdir(), 'manifest-'));
    const path = join(dir, 'AndroidManifest.xml');
    writeFileSync(path, '<manifest scheme="com.messiasneto.vamoplay"></manifest>');
    expect(() => assertAndroidDeepLinks(path)).toThrow(/App Link \/entrar/);
  });

  it('rejeita iOS sem URL scheme', () => {
    const dir = mkdtempSync(join(tmpdir(), 'plist-'));
    const path = join(dir, 'Info.plist');
    writeFileSync(path, '<plist></plist>');
    expect(() => assertIosUrlScheme(path)).toThrow(/URL scheme/);
  });

  it('iOS (Capacitor 9): App.swift repassa o deep link do login e o SceneDelegate não intercepta (#288)', () => {
    expect(assertIosOpenUrlForwarding()).toBe(true);
  });

  it('rejeita App.swift sem .onOpenURL', () => {
    const app = tmpFile('App.swift', 'struct A: App {}');
    const scene = tmpFile('SceneDelegate.swift', 'class SceneDelegate {}');
    expect(() => assertIosOpenUrlForwarding(app, scene)).toThrow(/onOpenURL/);
  });

  it('rejeita SceneDelegate que implementa openURLContexts', () => {
    const app = tmpFile('App.swift', '.onOpenURL { url in SceneDelegateProxy.shared.handle(openURL: url) }');
    const scene = tmpFile('SceneDelegate.swift', 'func scene(_ s: UIScene, openURLContexts c: Set<UIOpenURLContext>) {}');
    expect(() => assertIosOpenUrlForwarding(app, scene)).toThrow(/openURLContexts/);
  });

  it('Android compila e mira a API 37 (#288)', () => {
    expect(assertAndroidSdkLevels()).toBe(true);
  });

  it('rejeita target abaixo de 37 ou ausente', () => {
    expect(() => assertAndroidSdkLevels(tmpFile('v.gradle', 'compileSdkVersion = 37\ntargetSdkVersion = 35'))).toThrow(/targetSdkVersion.*35/);
    expect(() => assertAndroidSdkLevels(tmpFile('v.gradle', 'targetSdkVersion = 37'))).toThrow(/compileSdkVersion.*nada/);
  });

  it('rejeita app/build.gradle que não aplica o targetSdk (cairia para o minSdk)', () => {
    const vars = tmpFile('v.gradle', 'compileSdkVersion = 37\ntargetSdkVersion = 37');
    const app = tmpFile('build.gradle', 'defaultConfig {\n  minSdk = rootProject.ext.minSdkVersion\n}');
    expect(() => assertAndroidSdkLevels(vars, { appGradlePath: app })).toThrow(/targetSdk = rootProject/);
  });
});
