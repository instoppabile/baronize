import test from 'node:test';
import assert from 'node:assert/strict';
import https from 'node:https';
import { EventEmitter } from 'node:events';
import { Readable } from 'node:stream';
import { upstream } from '../lib/network.ts';
process.env.IPTV_PLAYLIST_URL='https://8.8.8.8/list.m3u';
process.env.IPTV_ALLOWED_ORIGINS='https://127.0.0.1';
test('network pins validated IP without a second DNS lookup and keeps TLS host',async t=>{
  let calls=0;
  t.mock.method(https,'request',(url:URL,options:{autoSelectFamily:boolean;family:number;lookup:Function},callback:Function)=>{
    calls++;assert.equal(url.hostname,'8.8.8.8');assert.equal(options.autoSelectFamily,false);assert.equal(options.family,4);
    options.lookup('8.8.8.8',{},(error:unknown,address:string,family:number)=>{assert.equal(error,null);assert.equal(address,'8.8.8.8');assert.equal(family,4);});
    const request=new EventEmitter() as EventEmitter&{setTimeout:()=>void;end:()=>void};request.setTimeout=()=>{};request.end=()=>{const response=Readable.from([]) as Readable&{headers:object;statusCode:number};response.headers={};response.statusCode=200;callback(response);};return request;
  });
  const {response}=await upstream('https://8.8.8.8/segment.ts',new AbortController().signal);assert.equal(response.statusCode,200);assert.equal(calls,1);
  await assert.rejects(upstream('https://127.0.0.1/private',new AbortController().signal));assert.equal(calls,1);
});
