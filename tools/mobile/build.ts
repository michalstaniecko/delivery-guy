/**
 * Builds the app for the stores and for installing by hand, into `builds/`:
 *
 *   npx tsx tools/mobile/build.ts android   # AAB for Google Play and APK for a phone
 *   npx tsx tools/mobile/build.ts ios       # archive for TestFlight
 *
 * Run `npm run mobile:sync` first. Sends nothing anywhere.
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const ANDROID_PROJECT = 'android/app/build.gradle';
const IOS_PROJECT = 'ios/App/App.xcodeproj/project.pbxproj';
const IOS_TEAM = '8A9ZJPAGY8';

const platforms: Record<string, () => string[]> = { android: buildAndroid, ios: buildIos };

const build = platforms[process.argv[2] ?? ''];
if (!build) throw new Error(`Say which app to build: ${Object.keys(platforms).join(' or ')}`);
for (const path of build()) console.log(`Built ${path}`);

function buildAndroid(): string[] {
  const version = readVersion(ANDROID_PROJECT, /versionName "(.+)"/g, /versionCode (\d+)/g);
  const bundle = newBuildPath(version, 'aab');
  const apk = newBuildPath(version, 'apk');
  run('./gradlew', ['bundleRelease', 'assembleRelease'], 'android');
  copyFileSync('android/app/build/outputs/bundle/release/app-release.aab', bundle);
  // Without the upload key Gradle calls the file app-release-unsigned.apk, which no phone installs.
  copyFileSync('android/app/build/outputs/apk/release/app-release.apk', apk);
  return [bundle, apk];
}

function buildIos(): string[] {
  const version = readVersion(
    IOS_PROJECT,
    /MARKETING_VERSION = (.+);/g,
    /CURRENT_PROJECT_VERSION = (\d+);/g,
  );
  const archive = newBuildPath(version, 'xcarchive');
  run('xcodebuild', [
    ...['-project', 'ios/App/App.xcodeproj', '-scheme', 'App'],
    ...['-destination', 'generic/platform=iOS', '-archivePath', archive],
    ...['-allowProvisioningUpdates', `DEVELOPMENT_TEAM=${IOS_TEAM}`, 'archive'],
  ]);
  return [archive];
}

function readVersion(project: string, name: RegExp, build: RegExp): string {
  const source = readFileSync(project, 'utf8');
  return `${readOnlyValue(source, name)}-build${readOnlyValue(source, build)}`;
}

/** Xcode keeps a copy for each configuration, and they have to agree. */
function readOnlyValue(source: string, pattern: RegExp): string {
  const values = new Set([...source.matchAll(pattern)].map((match) => match[1]));
  const [value] = values;
  if (!value || values.size > 1) throw new Error(`Expected one value of ${pattern}`);
  return value;
}

/** A build that may already be in a store must not be replaced by another with the same number. */
function newBuildPath(version: string, extension: string): string {
  const path = join(buildsDirectory(), `rattletown-${version}.${extension}`);
  if (existsSync(path)) throw new Error(`${path} exists, raise the build number`);
  return path;
}

/** One directory for all git worktrees, which come and go. */
function buildsDirectory(): string {
  const gitDirectory = execFileSync('git', ['rev-parse', '--git-common-dir'], { encoding: 'utf8' });
  const directory = join(dirname(resolve(gitDirectory.trim())), 'builds');
  mkdirSync(directory, { recursive: true });
  return directory;
}

function run(command: string, args: string[], cwd = '.'): void {
  execFileSync(command, args, { cwd, stdio: 'inherit' });
}
