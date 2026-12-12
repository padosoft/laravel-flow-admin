<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Support;

use RuntimeException;

/**
 * Another save of the same definition committed between the checksum check
 * and our write; thrown inside the transaction so it rolls back.
 *
 * @internal
 */
final class ConcurrentSaveException extends RuntimeException {}
