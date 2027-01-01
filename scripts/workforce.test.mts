import test from "node:test";
import assert from "node:assert/strict";
import {ROLE_KEYS,ROLES,artifactPath,taskActions,isWorkAction,recentReceipt,FILE_LIMIT} from "../src/lib/workforce.ts";
const t="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",f="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
test("exact four responsibilities, designer is existing main role",()=>{
 assert.deepEqual(ROLE_KEYS,["marketing","designer","inquiries","social"]);
 assert.match(ROLES.designer.guidance,/existing shared Graphic Designer/);
});
test("no immediate approval or work status from draft",()=>{
 assert.deepEqual(taskActions("draft"),["queue","archive"]);
 assert.deepEqual(taskActions("queued"),["start","block"]);
 assert.deepEqual(taskActions("in_progress"),["progress","block","submit_review"]);
 assert.deepEqual(taskActions("review"),["approve","revise"]);
 assert.deepEqual(taskActions("complete",false),[]);
 assert.equal(isWorkAction("queue"),false);assert.equal(isWorkAction("start"),true);
 assert.equal(recentReceipt(null),false);assert.equal(recentReceipt("2027-01-01T00:00:00Z",Date.parse("2027-01-01T02:00:00Z")),false);
});
test("private files restrict type, size, sanitized paths; CSV download-only",()=>{
 assert.equal(artifactPath(t,f,"image/png",10),t+"/"+f+".png");
 assert.equal(artifactPath(t,f,"text/csv",10),t+"/"+f+".csv");
 for(const [type,size] of [["text/html",10],["image/svg+xml",10],["image/png",FILE_LIMIT+1],["image/png",0]] as const)assert.throws(()=>artifactPath(t,f,type,size));
 assert.throws(()=>artifactPath("../media",f,"image/png",2));
});
