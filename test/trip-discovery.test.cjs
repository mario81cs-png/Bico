'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {discoverTrip}=require('../lib/trip-discovery.cjs');
const mockResponse=data=>({ok:true,status:200,json:async()=>data});
const noNet=()=>{throw Error('No external call expected');};
const city=(name,latitude,longitude,country_code,country,population,admin1)=>({name,latitude,longitude,country_code,country,population,admin1,feature_code:'PPL'});
const lisboa=city('Lisboa',38.72509,-9.1498,'PT','Portugal',517802,'Distrito de Lisboa');
const lisbonOhio=city('Lisbon',40.772,-80.768,'US','Estados Unidos',2727,'Ohio');
function page(pageid,title,description,wikibase_item,lat=38.728,lon=-9.153,extraProps={}) {
  return {pageid,ns:0,title,description,coordinates:[{lat,lon}],pageprops:{wikibase_item,...extraProps}};
}

test('curated Estambul suggestions work offline in a future window and cover local food, visits, walks and markets',async()=>{
  const output=await discoverTrip({destination:'İstanbul, Türkiye',startDate:'2028-07-14',endDate:'2028-07-22'}, {fetchImpl:noNet});
  assert.equal(output.status,'ok');assert.equal(output.destination.name,'Estambul');
  assert.equal(output.suggestions.length,16);assert.ok(output.notice.includes('no eventos confirmados'));
  for(const name of ['Patrimonio','Museos','Gastronomía local','Paseos','Mercados']) assert.ok(output.suggestions.some(i=>i.category===name),name);
  assert.ok(output.suggestions.every(s=>s.availability==='verify_hours'&&s.sourceUrl.startsWith('https://')&&s.mapsUrl.includes('google.com/maps/search')));
});

test('Madrid seed respects limit; other destination requests are not silently redirected to Madrid',async()=>{
  const output=await discoverTrip({destination:'Madrid, España',limit:4},{fetchImpl:noNet});
  assert.equal(output.destination.countryCode,'ES');assert.equal(output.suggestions.length,4);
  const none=await discoverTrip({destination:'Madrid, México'},{fetchImpl:async()=>mockResponse({results:[]})});
  assert.equal(none.status,'not_found');assert.equal(none.suggestions.length,0);
});

test('a different city resolves dynamically, gets attributed geolocated sources, rejects noise and deduplicates languages',async()=>{
  const calls=[];
  const fetchImpl=async raw=>{
    const url=new URL(raw);calls.push(url);
    if(url.hostname==='geocoding-api.open-meteo.com'){
      assert.equal(url.searchParams.get('name'),'Lisbon');
      return mockResponse({results:[lisboa,lisbonOhio]});
    }
    const es=url.hostname==='es.wikipedia.org';
    return mockResponse({query:{pages:es?[
      page(111,'Museo Calouste Gulbenkian','Museo de arte en Lisboa','Q1234'),
      page(112,'Jardín Botánico de Lisboa','Jardín botánico en Portugal','Q1235'),
      page(113,'Estación de metro Parque','Estación de metro','Q1236'),
      page(114,'Museo distante','Museo en otra ciudad','Q1237',39.100,-9.11),
      page(119,'Mercado (desambiguación)','Mercado','Q1238',38.728,-9.153,{disambiguation:''})
    ]:[
      page(210,'Calouste Gulbenkian Museum','Art museum in Lisbon','Q1234'),
      page(211,'Mercado da Ribeira','Food market in Lisbon','Q1239')
    ]}});
  };
  const out=await discoverTrip({destination:'Lisbon',limit:100},{fetchImpl});
  assert.equal(out.destination.name,'Lisboa');assert.equal(out.suggestions.length,3);assert.equal(calls.length,3);
  assert.ok(out.source.includes('GeoNames'));assert.ok(out.suggestions.every(s=>s.availability==='verify_hours'&&s.sourceUrl.includes('wikipedia.org/?curid=')));
  assert.ok(out.suggestions.some(s=>s.category==='Gastronomía local'));assert.ok(out.suggestions.some(s=>s.category==='Paseos'));
  assert.ok(!out.suggestions.some(s=>s.title.startsWith('Estación')));
});

test('Ambiguous city returns choices, does not discover until clarified',async()=>{
  const fetchImpl=async raw=>{
    assert.equal(new URL(raw).hostname,'geocoding-api.open-meteo.com');
    return mockResponse({results:[city('Springfield',42.1,-72.6,'US','Estados Unidos',155000,'Massachusetts'),city('Springfield',39.8,-89.65,'US','Estados Unidos',115000,'Illinois')]});
  };
  const out=await discoverTrip({destination:'Springfield'},{fetchImpl});
  assert.equal(out.status,'ambiguous');assert.equal(out.candidates.length,2);
  assert.match(out.candidates[1].query,/Illinois/);
});

test('handles offline provider, bounded time and invalid date',async()=>{
  const r=await discoverTrip({destination:'Lisboa'},{fetchImpl:()=>new Promise(()=>{}),timeoutMs:8});
  assert.equal(r.status,'unavailable');
  await assert.rejects(discoverTrip({destination:'Madrid',startDate:'2027-02-29'}),RangeError);
  await assert.rejects(discoverTrip({destination:'Madrid',startDate:'2027-04-04',endDate:'2027-04-02'}),RangeError);
});
