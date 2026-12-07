<?php

namespace App\Shared\Infrastructure\Security;

class ImportLimitException extends \RuntimeException
{
    private int $httpStatus;

    public function __construct(
        string $message,
        int $httpStatus = 400,
        int $code = 0,
        ?\Throwable $previous = null
    ) {
        parent::__construct($message, $code, $previous);
        $this->httpStatus = $httpStatus;
    }

    public function getHttpStatus(): int
    {
        return $this->httpStatus;
    }
}
