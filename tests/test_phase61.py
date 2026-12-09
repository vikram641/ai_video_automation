import json
import unittest
from unittest.mock import patch
from pipeline.shorts import research_sources as r

class ResearchTests(unittest.TestCase):
    def setUp(self):
        self.quotes = [f'This is a sufficiently long factual source sentence number {i}.' for i in range(4)]
        self.sources = [{'url':'https://en.wikipedia.org/wiki/Test','title':'Test','text':' '.join(self.quotes)}]
    def test_exact_quotes(self):
        result = r.notes('test', self.sources, lambda _:json.dumps({'headline':'Test','facts':[{'source':0,'quote':q} for q in self.quotes]}))
        self.assertIn('RETRIEVED_SOURCE_EXCERPTS',result)
        self.assertIn(self.quotes[0],result)
    def test_invented_quote(self):
        with self.assertRaises(ValueError):
            r.notes('test',self.sources,lambda _:json.dumps({'headline':'Test','facts':[{'source':0,'quote':'Invented claim that is definitely not in the article.'}]}))
    def test_no_results(self):
        with patch.object(r,'request',return_value={}):
            with self.assertRaises(RuntimeError): r.retrieve('test')
    def test_retrieval(self):
        with patch.object(r,'request',side_effect=[{'query':{'search':[{'pageid':1}]}},{'query':{'pages':{'1':{'title':'Test','extract':'Source text. '*100}}}}]):
            self.assertEqual(r.retrieve('test')[0]['url'],'https://en.wikipedia.org/wiki/Test')
    def test_retry_selection(self):
        good = json.dumps({'headline':'Test','facts':[{'source':0,'quote':q} for q in self.quotes]})
        from unittest.mock import Mock
        generate = Mock(side_effect=[json.dumps({'headline':'Test','facts':[]}),good])
        self.assertIn(self.quotes[0], r.notes('test',self.sources,generate))
        self.assertEqual(generate.call_count,2)

    def test_expanded_retrieval(self):
        from unittest.mock import Mock
        bad = json.dumps({'headline':'Test','facts':[]})
        good = json.dumps({'headline':'Test','facts':[{'source':0,'quote':q} for q in self.quotes]})
        generate = Mock(side_effect=[bad,bad,json.dumps({'queries':['Focused']}),good])
        with patch.object(r,'retrieve',return_value=self.sources) as retrieve:
            self.assertIn(self.quotes[0],r.research('test',generate))
            self.assertEqual(retrieve.call_count,2)
