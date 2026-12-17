import {test} from 'node:test';
import assert from 'node:assert/strict';
import {evaluateChecks} from '../src/checks.js';

const sha='1'.repeat(40);
const check={id:1,app:{id:12526,slug:'sonarqubecloud'},head_sha:sha,
  name:'SonarCloud Code Analysis',status:'completed',conclusion:'success',
  output:{title:'Quality Gate passed'},
  details_url:'https://sonarcloud.io/dashboard?id=YashasviThakur_slow-burn&branch=main'};
test('require a matching Sonar app, repo, branch, revision and affirmative gate',()=>{
  assert.equal(evaluateChecks([check],sha).ok,true);
  for(const change of [{app:{id:0}},{head_sha:'bad'},{status:'queued'},
      {details_url:check.details_url.replace('main','test')},{details_url:'https://example.org'},
      {output:{title:'Quality Gate not computed'}},{conclusion:'failure'}]){
    assert.equal(evaluateChecks([{...check,...change}],sha).ok,false);
  }
});
test('newer neutral result overrides stale success',()=>{
  const neutral={...check,id:2,conclusion:'neutral',output:{title:'Quality Gate not computed'}};
  const result=evaluateChecks([check,neutral],sha);
  assert.equal(result.ok,false);
  assert.equal(result.reason,neutral.output.title);
});
