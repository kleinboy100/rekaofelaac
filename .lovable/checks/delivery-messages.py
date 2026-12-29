import asyncio, json, base64, time
from pathlib import Path
from playwright.async_api import async_playwright, expect

ROOT=Path(__file__).parent
expect.set_options(timeout=15000)
UID='00000000-0000-4000-8000-000000000001'
OID='00000000-0000-4000-8000-000000000002'
MID='00000000-0000-4000-8000-000000000003'
CID='00000000-0000-4000-8000-000000000004'
DATE='2026-12-27T11:00:00Z'

async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  for width,height in [(1280,1800),(360,545)]:
   context=await browser.new_context(viewport={'width':width,'height':height})
   page=await context.new_page()
   page.on('pageerror',lambda error:print('PAGEERROR',error))
   messages=[]
   role="customer"
   user={'id':UID,'email':'screen-check@example.invalid','aud':'authenticated','role':'authenticated','created_at':DATE,'app_metadata':{},'user_metadata':{}}
   def part(data):return base64.urlsafe_b64encode(json.dumps(data).encode()).decode().rstrip('=')
   token=part({'alg':'none'})+'.'+part({'sub':UID,'aud':'authenticated','role':'authenticated','exp':int(time.time())+3600})+'.screen-check-only'
   async def auth(route):
    if '/token' in route.request.url:
     await route.fulfill(json={'access_token':token,'refresh_token':'screen-check-only','expires_in':3600,'token_type':'bearer','user':user})
    else:await route.fulfill(json=user)
   async def rest(route):
    url=route.request.url
    if '/delivery_zones' in url:
     await route.continue_();return
    if '/menu_categories' in url: data=[{'id':CID,'name':'Traditional Food','is_active':True,'display_order':0,'created_at':DATE,'updated_at':DATE}]
    elif '/menu_items' in url:data=[{'id':MID,'category_id':CID,'name':'Screen test meal','description':'A test meal for checkout verification.','price':144.9,'is_available':True,'is_featured':False,'display_order':0,'image_path':None,'created_at':DATE,'updated_at':DATE}]
    elif '/user_roles' in url:data=[] if 'role=eq.driver' in url else {'role':role}
    elif '/profiles' in url:data={'id':UID,'display_name':'Screen Test','phone':'0712345678','created_at':DATE,'updated_at':DATE}
    elif '/rpc/is_staff_manager' in url:data=False
    elif '/order_messages' in url:
     if route.request.method=='POST':
      payload=route.request.post_data_json
      assert payload['order_id']==OID and payload['sender_id']==user['id'] and payload['body'] in ('Please ring at the gate.', 'We will ring when we arrive.')
      messages.append({'id':'00000000-0000-4000-8000-000000000005',**payload,'created_at':DATE})
      await route.fulfill(status=201,body='');return
     data=list(reversed(messages))
    elif '/orders' in url:data=[{'id':OID,'customer_id':UID,'assigned_driver_id':None,'status':'confirmed','fulfillment':'delivery','recipient_name':'Screen Test','recipient_phone':'0712345678','delivery_address':'12 Main Road, Flamwood','delivery_area':'Flamwood','delivery_instructions':'','subtotal':144.9,'delivery_fee':35,'total':179.9,'created_at':DATE,'updated_at':DATE,'picked_up_at':None,'customer_received_at':None}]
    else:data=[]
    await route.fulfill(json=data)
   await page.route('**/auth/v1/**',auth)
   await page.route('**/rest/v1/**',rest)
   try:
    await page.goto('http://localhost:8080',wait_until='domcontentloaded')
    await expect(page.get_by_role('button',name='Add Screen test meal',exact=True)).to_be_visible()
    await page.get_by_role('button',name='Add Screen test meal',exact=True).click()
    await page.get_by_role('button',name='Cart',exact=False).filter(visible=True).first.click()
    dialog=page.get_by_role('dialog')
    await expect(dialog.get_by_role('heading',name='Your basket',exact=True)).to_be_visible()
    address=dialog.get_by_role('textbox',name='Delivery address',exact=True)
    await address.fill('12 Main Road, flam')
    await dialog.get_by_role('button',name='Flamwood R35.00',exact=True).click()
    await expect(address).to_have_value('12 Main Road, Flamwood')
    await expect(dialog.get_by_text('R179.90',exact=True)).to_be_visible()
    await page.screenshot(path=str(ROOT/f'delivery-{width}.png'))
    await expect(dialog.get_by_role('button',name='Continue to sign in',exact=False)).to_be_enabled()
    await address.fill('12 Main Road, Kan')
    await dialog.get_by_role('button',name='Kanana R110.00',exact=True).click()
    await expect(dialog.get_by_text('This area requires at least R150.00 in meals. Add R5.10 more before delivery.',exact=True)).to_be_visible()
    await expect(dialog.get_by_role('button',name='Continue to sign in',exact=False)).to_be_disabled()
    await dialog.get_by_role('button',name='Add one Screen test meal',exact=True).click()
    await expect(dialog.get_by_text('R399.80',exact=True)).to_be_visible()
    await expect(dialog.get_by_role('button',name='Continue to sign in',exact=False)).to_be_enabled()
    await dialog.get_by_role('button',name='Collection',exact=True).click()
    await expect(dialog.locator('.cart-total').get_by_text('R289.80',exact=True)).to_be_visible()
    await expect(address).to_have_count(0)
    await page.screenshot(path=str(ROOT/f'checkout-{width}.png'))
    await dialog.get_by_role('button',name='Close',exact=True).click()
    print('PASS',width,'real area suggestions, R35/R110 totals, R150 minimum and free collection')
    await page.get_by_role('button',name='Sign in',exact=True).filter(visible=True).first.click()
    dialog=page.get_by_role('dialog')
    await dialog.get_by_role('textbox',name='Email address',exact=True).fill('screen-check@example.invalid')
    await dialog.get_by_label('Password',exact=True).fill('screen-check-only')
    await dialog.get_by_role('button',name='Sign in',exact=False).filter(visible=True).first.click()
    await expect(page.get_by_role('button',name='Open account',exact=True)).to_be_visible()
    await page.get_by_role('button',name='Messages · #00000000',exact=True).click()
    dialog=page.get_by_role('dialog')
    await expect(dialog.get_by_text('No messages yet. Ask the kitchen a question about this order.',exact=True)).to_be_visible()
    await dialog.get_by_role('textbox',name='Message about this order',exact=True).fill('Please ring at the gate.')
    await dialog.get_by_role('button',name='Send message',exact=True).click()
    await expect(dialog.get_by_text('Please ring at the gate.',exact=True)).to_be_visible()
    await expect(dialog.get_by_role('textbox',name='Message about this order',exact=True)).to_have_value('')
    await page.screenshot(path=str(ROOT/f'message-{width}.png'))
    await dialog.get_by_role('button',name='Close',exact=True).click()
    await page.get_by_role('button',name='Messages · #00000000',exact=True).click()
    await expect(page.get_by_role('dialog').get_by_text('Please ring at the gate.',exact=True)).to_be_visible()
    print('PASS',width,'mocked message UI sends to specific order and reloads conversation')
    await page.get_by_role('dialog').get_by_role('button',name='Close',exact=True).click()
    role='admin'
    user['id']='00000000-0000-4000-8000-000000000006'
    await page.reload(wait_until='domcontentloaded')
    await expect(page.get_by_role('button',name='Open account',exact=True)).to_be_visible()
    if width==360:
     await page.get_by_role('navigation',name='Mobile navigation',exact=True).get_by_role('button',name='Kitchen',exact=True).click()
    else:
     await page.get_by_role('navigation',name='Main navigation',exact=True).get_by_role('button',name='Kitchen & admin',exact=True).click()
    await page.get_by_role('button',name='Kitchen orders 1',exact=True).click()
    await expect(page.get_by_role('heading',name='Kitchen order board',exact=True)).to_be_visible()
    await page.get_by_role('button',name='Messages · #00000000',exact=True).click()
    dialog=page.get_by_role('dialog')
    await expect(dialog.get_by_text('Please ring at the gate.',exact=True)).to_be_visible()
    await dialog.get_by_role('textbox',name='Message about this order',exact=True).fill('We will ring when we arrive.')
    await dialog.get_by_role('button',name='Send message',exact=True).click()
    await expect(dialog.get_by_text('We will ring when we arrive.',exact=True)).to_be_visible()
    await expect(dialog.get_by_text('Kitchen team',exact=True)).to_be_visible()
    await page.screenshot(path=str(ROOT/f'admin-message-{width}.png'))
    print('PASS',width,'mocked kitchen account opens the order and replies')
   except Exception:
    print('FAILED at',page.url);print(await page.locator('body').aria_snapshot());await page.screenshot(path=str(ROOT/'failure.png'));raise
   await context.close()
  await browser.close()
asyncio.run(main())
