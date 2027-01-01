import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizePhone, validHttps } from "../src/lib/partner-intake.ts";
test("normalize common domestic mobile formats",()=>{assert.equal(normalizePhone("+91 99999 90001"),"9999990001");assert.equal(normalizePhone("9999990001"),"9999990001");assert.equal(normalizePhone("+44 1234567890"),"441234567890");});
test("only optional valid HTTPS links without credentials or whitespace",()=>{for(const s of ["","https://example.com/catalog","https://example.com?a=1"])assert(validHttps(s));for(const s of ["http://example.com","javascript:alert(1)","https://user@example.com","https://example.com/a b","https://localhost"])assert(!validHttps(s));});
