import json
import unittest
from unittest.mock import Mock
from pipeline.shorts.story_quality import (
    DIMENSIONS, editorial_loop, parse_review, repair_prompt, source_urls,
    story_problems, structural_repair_prompt,
)


def review(score=9, claims=None):
    return json.dumps({'scores': dict.fromkeys(DIMENSIONS, score), 'issues': [], 'unsupported_claims': claims or []})


class StoryTests(unittest.TestCase):
    def test_repair_prompt_makes_each_qa_issue_actionable(self):
        issues = [
            'Scenes 3 and 4 repeat the same fact.',
            'Scenes 16–18 repeat adjudicator verification.',
            'The script stitches unrelated topics together.',
        ]
        report = {'issues': issues, 'unsupported_claims': ['a claim without evidence']}
        prompt = repair_prompt(
            {'scenes': []}, report, 'verified research', 'record book',
            min_words=150, max_words=162, min_shots=20,
        )
        for issue in issues:
            self.assertIn(issue, prompt)
        self.assertIn('review scores to strengthen weak hook', prompt)
        self.assertIn('state that fact only once', prompt)
        self.assertIn('Do not pad with repeated verification', prompt)
        self.assertIn('one canonical name or title', prompt)
        self.assertIn('combine a record setting and result', prompt)
        self.assertIn('every adjacent narration pair', prompt)
        self.assertIn('one research-supported through-line', prompt)
        self.assertIn('Do not keep unrelated facts', prompt)
        self.assertIn('syntactically valid JSON object', prompt)
        self.assertIn('no markdown or commentary', prompt)
        self.assertIn('150–162 narration words', prompt)
        self.assertIn('a claim without evidence', prompt)

    def test_structural_repair_targets_all_hard_limits(self):
        prompt = structural_repair_prompt(
            'base prompt', {'scenes': []}, [
                'narration length 179; expected 150–162',
                'need at least 20 scenes',
                'opening hook exceeds 12 words',
            ],
            min_words=150, max_words=162, min_shots=20,
        )
        self.assertIn('150–162 words', prompt)
        self.assertIn('at least 20 scenes', prompt)
        self.assertIn('no longer than 12 words', prompt)
        self.assertIn('narration length 179', prompt)
        self.assertIn('add distinct story beats', prompt)

    def test_sources(self):
        self.assertEqual(source_urls('NASA — https://nasa.gov/a. https://nasa.gov/a'), ['https://nasa.gov/a'])
    def test_low_score(self):
        self.assertFalse(parse_review(review(7), 8)['passed'])
    def test_claim_blocks(self):
        self.assertFalse(parse_review(review(claims=['gravity disappears']), 8)['passed'])
    def test_malformed_review(self):
        with self.assertRaises(ValueError):
            parse_review('{}', 8)
    def test_revision(self):
        draft = Mock(side_effect=[{'a': 1}, {'a': 2}])
        critic = Mock(side_effect=[review(6), review()])
        result, report = editorial_loop(draft, critic, lambda _: [])
        self.assertEqual(result, {'a': 2})
        self.assertTrue(report['passed'])
        self.assertIn('scores', draft.call_args.args[0])
    def test_no_best_attempt(self):
        with self.assertRaises(RuntimeError):
            editorial_loop(Mock(return_value={}), Mock(return_value=review(2)), lambda _: [], attempts=2)
    def test_invalid_skips_critic(self):
        critic = Mock()
        with self.assertRaises(RuntimeError):
            editorial_loop(Mock(return_value={}), critic, lambda _: ['bad'], attempts=2)
        critic.assert_not_called()
    def test_scene_validation(self):
        script = {'title': 'Orbit', 'cast': {}, 'new_objects': [], 'scenes': [{'narration': 'Why do astronauts float?', 'set': 'cabin'}, {'narration': 'They are in free fall.', 'props': [{'name': 'earth'}]}]}
        opts = dict(min_words=8, max_words=12, min_shots=2)
        self.assertEqual(story_problems(script, **opts), [])
        script['scenes'][1]['characters'] = [{'who': 'missing'}]
        self.assertIn('scene 2: unknown character', story_problems(script, **opts))
    def test_empty_visual(self):
        script = {'title': 'Orbit', 'cast': {}, 'new_objects': [], 'scenes': [{'narration': 'Why float?'}]}
        self.assertIn('scene 1: no visual subject', story_problems(script, min_words=1, max_words=4, min_shots=1))
