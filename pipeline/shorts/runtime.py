"""Bounded runtime settings; quality gate is never bypassed by a profile."""
import os


def settings(config, env=None):
    env = os.environ if env is None else env
    profile = env.get('SHORTS_PROFILE', 'cloud' if env.get('GITHUB_ACTIONS') else 'local')
    if profile not in ('cloud', 'local'):
        raise ValueError('invalid SHORTS_PROFILE')
    concurrency = int(env.get('SHORTS_CONCURRENCY', config.get('concurrency', 2 if profile == 'cloud' else 1)))
    timeout = int(env.get('SHORTS_RENDER_TIMEOUT', 5400))
    if not 1 <= concurrency <= 8 or not 60 <= timeout <= 7200:
        raise ValueError('invalid render runtime limits')
    return concurrency, timeout
