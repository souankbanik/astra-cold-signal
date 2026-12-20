import test from 'node:test'
import assert from 'node:assert/strict'
import {directOnlyHost} from '../src/net/hosting.js'

test('OpenGame uses Direct on current and legacy static hosts',()=>{
  for(const domain of ['opengamesandbox.com','opengame.gg','opengame.io','opengameusercontent.com']){
    const page={hostname:'4pyvzc6v9843.'+domain,protocol:'https:'}
    assert.equal(directOnlyHost(page),true)
    assert.equal(directOnlyHost(page,'https://rooms.example.com'),false)
  }
})

test('portable games use Direct, other web servers still support rooms',()=>{
  assert.equal(directOnlyHost({hostname:'',protocol:'file:'}),true)
  for(const hostname of ['localhost','127.0.0.1','astra.vercel.app','otheropengamesandbox.com','opengame.gg.example.com']){
    assert.equal(directOnlyHost({hostname,protocol:'https:'}),false)
  }
})
