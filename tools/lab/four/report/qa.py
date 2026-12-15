from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,os
source=Path(sys.argv[1]).resolve()
with sync_playwright() as pw:
 for w,h in [(390,844),(852,393),(1280,820)]:
  b=pw.chromium.launch(executable_path=os.environ.get('LAB_CHROME',None),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-background-networking','--no-zygote','--single-process'])
  page=b.new_page(viewport={'width':w,'height':h},locale='ko-KR')
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(source.as_uri())
  def check(q):
   assert not errors,errors
   assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth+1'),(w,q)
   assert not page.evaluate('document.body.innerText.match(/NaN|undefined|Infinity/g)'),q
   if w in (390,1280): page.screenshot(path='qa-'+str(w)+'-'+q+'.png')
  check('overview')
  page.locator('#view button').nth(1).click();check('trio')
  nav=page.locator('nav button')
  nav.nth(1).click();check('reach')
  for i in (1,2,0):
   page.locator('#view button').nth(i).click();check('scope'+str(i))
  nav.nth(2).click()
  assert page.locator('#list tbody tr').count()==80
  page.fill('#search','M12')
  assert page.locator('#list tbody tr').count()==1
  page.locator('#list button').first.click();check('detail')
  assert page.locator('details.rival').count()==3
  assert page.locator('details.rival tbody tr').count()==60
  page.locator('details.rival summary').first.click()
  check('opponents')
  for j,k in enumerate(['M15','M16','M17','M18']):page.locator('#picker select').nth(j).select_option(k)
  check('picked')
  page.locator('#view select').first.select_option('U11');check('changed')
  nav.nth(4).click();check('skills');assert page.locator('details').count()==47
  nav.nth(5).click();check('method')
  assert page.evaluate("""()=>{
    for(const group of fs){
      const set=new Set(),u=pool(group);
      function all(chosen,idx){
        if(chosen.length===5){set.add(record(chosen.join('+')));return}
        for(let i=idx;i<u.length;i++)all(chosen.concat(u[i]),i+1);
      }
      all([],0);
      if(set.size!==15504||Math.min(...set)!==fs.indexOf(group)*15504||Math.max(...set)!==(fs.indexOf(group)+1)*15504-1)return false;
    }
    return Object.keys(D.new.trio.trios).length===4560;
  }""")
  print(w,h,'PASS')
  b.close()
