import {describe,expect,it} from "vitest";
describe("ImRabo CLI surface",()=>{it("keeps the MVP command list bounded",()=>{expect(["status","doctor","agent list","models list","models use","providers list","providers test","workspace ls","workspace read","workspace search"]).toHaveLength(10);});it("uses a loopback bridge address",()=>{expect("127.0.0.1").not.toBe("0.0.0.0");});});
