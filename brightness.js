#!/usr/bin/osascript -l JavaScript

ObjC.import("Foundation");
ObjC.import("CoreGraphics");
ObjC.bindFunction("dlopen", ["pointer", ["string", "int"]]);
ObjC.bindFunction("malloc", ["pointer", ["unsigned long"]]);
ObjC.bindFunction("CGGetOnlineDisplayList", ["int", ["uint32", "pointer", "pointer"]]);
$.dlopen("/System/Library/PrivateFrameworks/DisplayServices.framework/DisplayServices", 1);
ObjC.bindFunction("DisplayServicesGetBrightness", ["int", ["uint32", "pointer"]]);
ObjC.bindFunction("DisplayServicesSetBrightness", ["int", ["uint32", "float"]]);

const STEP = 1 / 16;

function bytesFromPointer(ptr, length) {
  const desc = ObjC.unwrap($.NSData.dataWithBytesLength(ptr, length).description);
  const hex = (desc.split("bytes = 0x")[1] || "").match(/[0-9a-fA-F]{2}/g) || [];
  return hex.map((h) => parseInt(h, 16));
}

function readFloat(ptr) {
  const bytes = bytesFromPointer(ptr, 4);
  const buffer = new ArrayBuffer(4);
  const view = new DataView(buffer);
  bytes.forEach((byte, index) => view.setUint8(index, byte));
  return view.getFloat32(0, true);
}

function readUInt32(ptr) {
  const bytes = bytesFromPointer(ptr, 4);
  return bytes[0] | (bytes[1] << 8) | (bytes[2] << 16) | (bytes[3] << 24);
}

function displayIDs() {
  const max = 16;
  const ids = $.malloc(4 * max);
  const countPtr = $.malloc(4);
  $.CGGetOnlineDisplayList(max, ids, countPtr);
  const count = readUInt32(countPtr);
  const raw = bytesFromPointer(ids, 4 * count);
  const displays = [];
  for (let i = 0; i < count; i++) {
    const offset = i * 4;
    displays.push(
      raw[offset] |
        (raw[offset + 1] << 8) |
        (raw[offset + 2] << 16) |
        (raw[offset + 3] << 24)
    );
  }
  return displays;
}

const args = $.NSProcessInfo.processInfo.arguments;
const direction = String(ObjC.unwrap(args.objectAtIndex(args.count - 1)));
const delta = direction === "down" ? -STEP : STEP;
const brightness = $.malloc(4);

displayIDs().forEach((display) => {
  if ($.DisplayServicesGetBrightness(display, brightness) !== 0) return;
  const next = Math.min(1, Math.max(0, readFloat(brightness) + delta));
  $.DisplayServicesSetBrightness(display, next);
});
