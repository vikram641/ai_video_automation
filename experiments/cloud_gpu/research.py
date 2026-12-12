"""Collect source excerpts; retrieval is not independent factual verification."""
import json
import urllib.parse
import urllib.request

def request(params):
    url = "https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode(
        dict(params,format="json",formatversion=2))
    req = urllib.request.Request(url,headers={"User-Agent":"CloudExplainerResearch/1.0 (educational video research)"})
    with urllib.request.urlopen(req,timeout=30) as response:
        return json.load(response)

def collect(topic):
    if not isinstance(topic,str) or not topic.strip():
        raise ValueError("Topic required")
    data=request({"action":"query","list":"search","srsearch":topic,"srlimit":4})
    ids=[str(row["pageid"]) for row in data["query"]["search"]]
    if not ids:
        raise RuntimeError("No research sources found")
    pages=request({"action":"query","prop":"extracts|info","inprop":"url",
                   "explaintext":1,"exintro":1,"exchars":2500,"pageids":"|".join(ids)})
    sources=[{"title":p["title"],"url":p["fullurl"],"excerpt":p["extract"]}
             for p in pages["query"]["pages"] if p.get("extract") and p.get("fullurl")]
    if not sources:
        raise RuntimeError("No usable source excerpts")
    return sources
