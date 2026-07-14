#!/usr/bin/env bash

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PW="${PLAYWRIGHT_CLI:-/opt/homebrew/bin/playwright-cli}"
SESSION="-s=spotter-demo"
RAW="$ROOT/docs/.spotter-eld-demo.webm"
OUTPUT="$ROOT/docs/spotter-eld-demo.mp4"
URL="https://spotter-assignment-steel.vercel.app"

cleanup() {
  "$PW" "$SESSION" close >/dev/null 2>&1 || true
}

trap cleanup EXIT
rm -f "$RAW" "$OUTPUT"

"$PW" "$SESSION" open "$URL"
"$PW" "$SESSION" resize 1440 900
"$PW" "$SESSION" snapshot
"$PW" "$SESSION" video-start "$RAW" --size=1440x900
"$PW" "$SESSION" video-show-actions --duration=1100 --position=top-right --cursor=pointer

"$PW" "$SESSION" video-chapter "Spotter ELD Trip Planner" --description="Route planning and compliant driver logs in one workflow" --duration=1500
"$PW" "$SESSION" run-code 'async (page) => { await page.waitForTimeout(12000); }'

"$PW" "$SESSION" video-chapter "Plan a trip" --description="Current location, pickup, drop-off, and cycle usage" --duration=1500
"$PW" "$SESSION" run-code 'async (page) => {
  const entries = [
    ["Current location", "Birmingham, AL"],
    ["Pickup", "Nashville, TN"],
    ["Drop-off", "Chicago, IL"]
  ];
  for (const [label, value] of entries) {
    const field = page.getByRole("textbox", { name: label });
    await field.click();
    await field.fill("");
    await field.pressSequentially(value, { delay: 55 });
    await page.waitForTimeout(1400);
  }
  const cycle = page.getByRole("spinbutton", { name: "Current cycle used" });
  await cycle.click();
  await cycle.fill("18.5");
  await page.waitForTimeout(9000);
}'

"$PW" "$SESSION" video-chapter "Build the compliant plan" --description="Live geocoding, road routing, and HOS scheduling" --duration=1500
"$PW" "$SESSION" run-code 'async (page) => {
  await page.getByRole("button", { name: "Plan my trip" }).click();
  await page.getByRole("region", { name: "Your compliant trip plan" }).waitFor({ timeout: 45000 });
  await page.waitForTimeout(5000);
}'

"$PW" "$SESSION" video-chapter "Trip summary" --description="Distance, wheel time, total trip time, and cycle impact" --duration=1500
"$PW" "$SESSION" run-code 'async (page) => {
  const plan = page.getByRole("region", { name: "Your compliant trip plan" });
  await plan.scrollIntoViewIfNeeded();
  await page.waitForTimeout(15000);
}'

"$PW" "$SESSION" video-chapter "Route and duty-aware itinerary" --description="Mapped road geometry with ordered pickup, rest, and drop-off events" --duration=1500
"$PW" "$SESSION" run-code 'async (page) => {
  const map = page.locator(".leaflet-container");
  await map.waitFor({ timeout: 15000 });
  await map.scrollIntoViewIfNeeded();
  await page.waitForTimeout(18000);
  const itinerary = page.getByText("Duty-aware itinerary");
  await itinerary.scrollIntoViewIfNeeded();
  await page.waitForTimeout(18000);
}'

"$PW" "$SESSION" video-chapter "Daily ELD logs" --description="Complete 24-hour graphs, remarks, mileage, and duty totals" --duration=1500
"$PW" "$SESSION" run-code 'async (page) => {
  await page.getByRole("tab", { name: /Daily logs/ }).click();
  const logs = page.getByRole("article");
  const first = logs.nth(0);
  await first.scrollIntoViewIfNeeded();
  await page.waitForTimeout(8000);
  await first.getByRole("img", { name: /Duty status graph/ }).scrollIntoViewIfNeeded();
  await page.waitForTimeout(15000);
  await first.getByRole("heading", { name: "Remarks and duty changes" }).scrollIntoViewIfNeeded();
  await page.waitForTimeout(12000);
  const second = logs.nth(1);
  await second.scrollIntoViewIfNeeded();
  await page.waitForTimeout(8000);
  await second.getByRole("img", { name: /Duty status graph/ }).scrollIntoViewIfNeeded();
  await page.waitForTimeout(15000);
  await second.getByRole("heading", { name: "Remarks and duty changes" }).scrollIntoViewIfNeeded();
  await page.waitForTimeout(12000);
}'

"$PW" "$SESSION" video-chapter "Ready for review" --description="Typed, tested, responsive, and deployed on Vercel" --duration=1500
"$PW" "$SESSION" run-code 'async (page) => {
  await page.getByRole("heading", { name: "Your compliant trip plan" }).scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Print log sheets" }).hover();
  await page.waitForTimeout(15000);
}'

"$PW" "$SESSION" video-hide-actions
"$PW" "$SESSION" console error
"$PW" "$SESSION" video-stop
"$PW" "$SESSION" close
trap - EXIT

ffmpeg -y -i "$RAW" -an -c:v libx264 -preset slow -crf 24 -pix_fmt yuv420p -movflags +faststart "$OUTPUT"
rm -f "$RAW"
ffprobe -v error -show_entries format=duration,size -of default=noprint_wrappers=1 "$OUTPUT"
