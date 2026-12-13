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

    def test_notes_only_publish_selected_source(self):
        second_quotes = [f'This is another sufficiently long factual source sentence number {i}.' for i in range(4)]
        sources = self.sources + [{'url':'https://en.wikipedia.org/wiki/Other','title':'Other','text':' '.join(second_quotes)}]
        result = r.notes('test', sources, lambda _: json.dumps({
            'headline':'Test', 'facts':[{'source':0, 'quote':quote} for quote in self.quotes]
        }))
        self.assertIn(self.sources[0]['url'], result)
        self.assertNotIn(sources[1]['url'], result)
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

    def test_notes_reject_multiple_article_topics(self):
        second_quotes = [f'This is another sufficiently long factual source sentence number {i}.' for i in range(4)]
        sources = self.sources + [{'url':'https://en.wikipedia.org/wiki/Other','title':'Other','text':' '.join(second_quotes)}]
        mixed = json.dumps({'headline':'Two topics','facts':[
            *({'source':0, 'quote':quote} for quote in self.quotes[:2]),
            *({'source':1, 'quote':quote} for quote in second_quotes[:2]),
        ]})
        with self.assertRaisesRegex(ValueError, 'multiple article topics'):
            r.notes('test', sources, lambda _: mixed)

    def test_deterministic_notes_uses_one_article(self):
        first = {'url':'https://en.wikipedia.org/wiki/First','title':'First topic','text':' '.join(
            f'The record result number {i} shows a clearly documented outcome.' for i in range(4)
        )}
        second = {'url':'https://en.wikipedia.org/wiki/Second','title':'Second topic','text':' '.join(
            f'The record result number {i} gives a separate documented outcome.' for i in range(4)
        )}
        result = r.deterministic_notes('record result', [first, second])
        self.assertIn(first['url'], result)
        self.assertNotIn(second['url'], result)

    def test_expanded_retrieval(self):
        from unittest.mock import Mock
        bad = json.dumps({'headline':'Test','facts':[]})
        good = json.dumps({'headline':'Test','facts':[{'source':0,'quote':q} for q in self.quotes]})
        generate = Mock(side_effect=[bad,bad,json.dumps({'queries':['Focused']}),good])
        with patch.object(r,'retrieve',return_value=self.sources) as retrieve:
            self.assertIn(self.quotes[0],r.research('test',generate))
            self.assertEqual(retrieve.call_count,2)
