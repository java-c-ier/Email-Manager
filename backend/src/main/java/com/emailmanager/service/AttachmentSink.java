package com.emailmanager.service;

import java.io.IOException;
import java.io.OutputStream;

/**
 * Where a downloaded attachment is written. The service calls open() once it knows the file's
 * name and type, then streams the bytes straight through — nothing is buffered or stored.
 */
@FunctionalInterface
public interface AttachmentSink {
    OutputStream open(String fileName, String contentType) throws IOException;
}
