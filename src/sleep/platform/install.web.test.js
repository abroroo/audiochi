/** @jest-environment node */
import { iosVersion, osFromUa } from "./install.web";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_4_1 like Mac OS X) AppleWebKit/605.1.15 " +
  "(KHTML, like Gecko) Version/18.4 Mobile/15E148 Safari/604.1";
const IPAD_DESKTOP =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) " +
  "Version/17.5 Safari/605.1.15";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 Chrome/131 Mobile";

describe("os and iOS version from the user agent (Settings › About, D34)", () => {
  it("iPhone: os and version", () => {
    expect(osFromUa(IPHONE)).toBe("ios");
    expect(iosVersion(IPHONE)).toBe("18.4");
  });

  it("iPad in desktop mode reports Safari's version; a Mac does not", () => {
    expect(iosVersion(IPAD_DESKTOP, 5)).toBe("17.5");
    expect(iosVersion(IPAD_DESKTOP, 0)).toBeNull();
  });

  it("Android and empty agents have no iOS version", () => {
    expect(osFromUa(ANDROID)).toBe("android");
    expect(iosVersion(ANDROID)).toBeNull();
    expect(iosVersion()).toBeNull();
  });
});
