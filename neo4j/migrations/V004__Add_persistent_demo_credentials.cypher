MATCH (user:USER {username: 'demo'})
SET user.passwordSalt = 'aa74a994b49d3cabd60d85b68cf9ffec',
    user.passwordHash = 'eaeb9de14fdf8fbe76b0f5162b75e43d173bbffaa7f944f4835faa7652bd4c569924caf3fe088b73b5f22e617e8ac1a49ab779bfef1b06dc77374b5ae74514cd'
