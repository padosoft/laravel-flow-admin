<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Schema;

/**
 * Palette categories, in palette order.
 *
 * @api
 */
enum NodeCategory: string
{
    case Trigger = 'trigger';
    case Condition = 'condition';
    case Ai = 'ai';
    case Action = 'action';
    case Flow = 'flow';
}
